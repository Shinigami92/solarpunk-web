import { paint } from '../../architecture/elements.ts';
import { orb, rod, slab } from '../../street/craft.ts';
import { brass } from '../../street/kinds.ts';
import { disc, face, hoop, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { rug, sconce } from '../furniture.ts';
import type { Person, Piece, Room, RoomPlan } from '../room.ts';
import { armchair, teaTable } from './herbs-seats.ts';
import { arcLamp, lampShade, roundRug, seat, sitting, tableLamp } from './home-seats.ts';
import { CREAM, flat, lie, matt, openBook, turned } from './home-things.ts';
import { shine } from './seeds-nursery.ts';
import { AIM, GOLD, greatTelescope, NIGHT, orrery, skyGlobe } from './stars-brass.ts';
import {
  bookcase,
  EMBER,
  foundList,
  HONEY,
  lampTalk,
  mapChest,
  moonRow,
  skyChart,
  walnut,
} from './stars-maps.ts';
import { domeEye, figure, nightCeiling, starOn } from './stars-sky.ts';
import { lying } from './study-paper.ts';
import { telescope } from './study-watch.ts';

const QUARTER = Math.PI / 2;

/** Edda's dark room on the terraces: a patient telescope, and one real night on the ceiling. */
export function edda(room: Room): RoomPlan {
  const { x0, x1, z0, z1, door, height } = room;
  const pieces: Piece[] = [];

  // The telescope looks out of its opening, right in front of whoever comes in.
  const scope = { x: x1 - 5.35, z: door.z - 0.35, turn: 1.32 } as const;
  const far = (height - 0.05 - AIM.high) / Math.tan(AIM.angle);
  const eye = [scope.x + Math.cos(scope.turn) * far, scope.z + Math.sin(scope.turn) * far] as const;
  pieces.push(greatTelescope(scope.x, scope.z, scope.turn));
  pieces.push(domeEye(room, eye[0], eye[1], 1.12, scope.turn));
  const sun = [x1 - 5.0, z1 - 3.1] as const;
  pieces.push(orrery(...sun));
  pieces.push(
    roundRug(...sun, 1.86, [[0.1, 0.17, 0.4], HONEY, [0.1, 0.17, 0.4], [0.16, 0.26, 0.5]]),
  );
  pieces.push(
    nightCeiling(room, [eye[0], eye[1]], 1.34, [
      ['tree', x1 - 1.95, door.z + 0.6, 1.15],
      ['whale', sun[0] + 0.7, sun[1] + 0.5, 1.35],
      ['heron', x0 + 1.3, z1 - 1.9, 1.05],
      ['tram', x1 - 2.6, z0 + 1.5, 1.1],
      ['kite', x0 + 1.6, z0 + 2.4, 1.0],
      ['snail', x1 - 1.3, z1 - 1.3, 0.9],
    ]),
  );

  // Books along the back wall
  const shelf = 2.5;
  pieces.push(bookcase(x0, z1 - 0.4 - shelf, 0, shelf, 2.36));
  pieces.push(ladder(x0 + 0.42, z1 - 2.2));
  for (const b of [0.9, 2.7, 4.5]) pieces.push(shine(x0 + 1.1, 1.7, z1 - b, 0.9));

  // Work at night: maps below the right window, and the long list along the wall beside it
  const right = room.windows.toSorted((a, b) => a.z - b.z)[0]!;
  const left = room.windows.toSorted((a, b) => b.z - a.z)[0]!;
  pieces.push(mapChest(x1 - 0.46, right.z - 0.1, Math.PI, 1.0));
  const list = x0 + 5.4;
  pieces.push(foundList(list, z0, QUARTER, 1.72));
  for (const way of [-1, 1]) pieces.push(reader(list + way * 0.95, z0));
  pieces.push(skyChart(x1 - 1.55, 1.72, z0, QUARTER, 0.5, 'kite'));
  pieces.push(desk(list, z0 + 0.36, 1.3));
  pieces.push(seat(list + 0.55, z0 + 1.02, -QUARTER, 'spindle', EMBER, HONEY));
  pieces.push(skyChart(x0, 1.72, z0 + 1.0, 0, 0.52, 'heron'));
  pieces.push(skyChart(x0, 1.72, z0 + 2.5, 0, 0.52, 'whale'));
  pieces.push(sconce(x0, 1.95, z0 + 1.76, 0, 1.2));
  pieces.push(lampTalk(x0 + 1.55, 1.32, z0, QUARTER));
  pieces.push(skyGlobe(x0 + 0.75, z0 + 0.8, 0.4));
  pieces.push(cabinet(x0, z0 + 2.5));

  // Chairs for those who talk until it gets light
  const corner = { x: x1 - 1.75, z: z1 - 1.25 } as const;
  pieces.push(rug(corner.x, corner.z, 1.25, 0.95, [0.6, 0.22, 0.14]));
  pieces.push(armchair(corner.x - 0.85, corner.z - 0.1, 0.25, [0.14, 0.3, 0.52], HONEY));
  pieces.push(armchair(corner.x + 0.95, corner.z - 0.1, Math.PI - 0.25, EMBER, CREAM));
  pieces.push(teaTable(corner.x + 0.05, corner.z + 0.2, { glaze: HONEY, cups: CREAM, top: 0.5 }));
  pieces.push(arcLamp(corner.x - 0.05, z1 - 0.28, -QUARTER, HONEY, 1.8, 0.72));
  pieces.push(moonRow(corner.x - 0.15, 2.2, z1, -QUARTER, 0.13));
  pieces.push(skyChart(sun[0] - 0.95, 1.75, z1, -QUARTER, 0.5, 'tree'));
  pieces.push(skyChart(sun[0] + 0.75, 1.75, z1, -QUARTER, 0.5, 'snail'));
  pieces.push(sconce(sun[0] - 0.1, 1.98, z1, -QUARTER, 1.2));
  pieces.push(telescope(x1 - 0.95, left.z - 2.35, 0.25));

  // Between door and telescope: a rose of the winds in the floor, and a table with a disc of stars
  pieces.push(rose((x1 + scope.x + 1.5) / 2 + 0.1, door.z + 0.05, 0.98));
  pieces.push(skyDisc(x1 - 2.45, z0 + 2.35));
  for (const a of [0.4, 2.5, 4.4])
    pieces.push(
      seat(
        x1 - 2.45 + Math.cos(a) * 0.82,
        z0 + 2.35 + Math.sin(a) * 0.82,
        a + Math.PI,
        'stool',
        a > 4 ? HONEY : EMBER,
      ),
    );

  // Small lamps with shades, and warm light that stays low
  pieces.push(shine(x1 - 1.6, 1.9, door.z, 1.3));
  pieces.push(shine(scope.x + 1.7, 1.5, scope.z - 0.6, 1.2));
  pieces.push(shine(scope.x - 1.7, 1.5, scope.z + 0.2, 1.1));

  const people: Person[] = [
    { x: x1 - 3.05, z: door.z + 1.05, turn: -0.35, does: 'stand', host: true },
    { x: scope.x - 1.28, z: scope.z - 1.2, turn: scope.turn - 0.35, does: 'stand' },
    sitting(corner.x - 0.8, corner.z - 0.09, 0.25),
    sitting(corner.x + 0.9, corner.z - 0.09, Math.PI - 0.25),
    { x: list - 0.75, z: z0 + 1.1, turn: -QUARTER, does: 'tend' },
  ];
  return {
    finish: {
      wall: paint('plaster', [0.13, 0.31, 0.74], 0.02),
      dado: { paint: paint('timber', [0.62, 0.46, 0.36], 0.08), height: 0.96 },
      floor: paint('timber', [1.5, 1.2, 0.86], 0.08),
      ceiling: paint('plaster', [0.12, 0.27, 0.74], 0.01),
      beams: false,
      trim: paint('plaster', [0.72, 0.5, 0.22], 0.05),
    },
    pieces,
    people,
  };
}

/** Star of two woods in the floor, on the line that runs to the north. */
const rose = (x: number, z: number, r: number): Piece => ({
  x,
  z,
  large: true,
  draw(d) {
    const y = 0.004;
    d.use('timber', [0.6, 0.42, 0.32], 0.05, 0.3);
    disc(d, 0, y, 0, r, 48);
    d.use('plaster', [0.86, 0.6, 0.26], 0.02, 0.4);
    for (const q of [r, r * 0.8, r * 0.34]) d.tube(hoop(0, y, 0, q, 56), 0.007, 4);
    for (const s of [-1, 1]) lie(d, s * (r + 0.42), y, 0, 0.42, 0.009);
    for (const [count, long, wide, from] of [
      [8, 0.56, 0.1, TAU / 16],
      [4, 0.74, 0.15, TAU / 8],
      [4, 0.96, 0.18, 0],
    ] as const)
      for (let k = 0; k < count; k++) {
        const a = from + (k / count) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const h = y + 0.002 + (count === 8 ? 0 : from ? 0.0016 : 0.0032);
        const tip: Vec3 = [c * long * r, h, s * long * r];
        const side = (w: number): Vec3 => [
          c * wide * 1.1 * r - s * w * r,
          h,
          s * wide * 1.1 * r + c * w * r,
        ];
        // Every ray has a light and a dark side.
        d.use('plaster', [0.94, 0.72, 0.42], 0.03, 0.4);
        face(d, [[0, h, 0], tip, side(wide)], 0, 1, 0);
        d.use('plaster', count === 8 ? [0.1, 0.3, 0.34] : [0.12, 0.2, 0.42], 0.03, 0.4);
        face(d, [[0, h, 0], side(-wide), tip], 0, 1, 0);
      }
  },
});

/** Round table with a disc that shows the stars of every evening of the year. */
const skyDisc = (x: number, z: number): Piece => ({
  x,
  z,
  large: true,
  solid: { hx: 0.42, hz: 0.42, top: 0.74 },
  glow: { x: 0.1, y: 1.15, power: 1.3 },
  draw(d, rng) {
    walnut(d, 0.3);
    turned(
      d,
      0,
      0,
      0,
      [
        [0.3, 0],
        [0.28, 0.04],
        [0.07, 0.08],
        [0.06, 0.6],
        [0.4, 0.69],
        [0.52, 0.7],
        [0.52, 0.74],
        [0, 0.74],
      ],
      32,
    );
    brass(d);
    d.tube(hoop(0, 0.745, 0, 0.42, 44), 0.008, 5);
    matt(d, NIGHT);
    disc(d, 0, 0.746, 0, 0.41, 40);
    const b = lying(0, 0.747, 0, 0.4);
    const ink = (o: Draft): void => void o.use('plaster', [1.5, 1.4, 1.1], 0, 0.4);
    figure(d, b, 'tree', 0.02, 0.1, 0.22, ink, [1.2, 0.82, 0.32]);
    figure(d, b, 'snail', -0.14, -0.16, 0.18, ink, [1.2, 0.82, 0.32]);
    figure(d, b, 'tram', 0.18, -0.14, 0.17, ink, [1.2, 0.82, 0.32]);
    ink(d);
    for (let k = 0; k < 40; k++) {
      const [a, q] = [rng.range(0, TAU), 0.39 * Math.sqrt(rng.next())];
      starOn(d, b, Math.cos(a) * q, Math.sin(a) * q, rng.range(0.003, 0.007), 2);
    }
    brass(d);
    slab(d, 0, 0.75, 0, 0.4, 0.755, 0.007, 1.1, flat);
    orb(d, 0, 0.757, 0, 0.018, { sides: 9, rows: 5, tall: 0.6 });
  },
});

/** Lamp on an arm above the list. */
const reader = (x: number, z: number): Piece => ({
  x,
  z,
  turn: QUARTER,
  glow: { x: 0.42, y: 2.1, power: 1.3 },
  draw(d) {
    brass(d);
    slab(d, 0.01, 2.36, 0, 0.01, 2.48, 0.03, 0, flat);
    d.tube(
      [
        [0.01, 2.42, 0],
        [0.3, 2.52, 0],
        [0.4, 2.42, 0],
      ],
      0.01,
      6,
    );
    lampShade(d, [0.4, 2.26, 0], EMBER, 0.15);
  },
});

/** Narrow desk below the list, on which the next line gets written. */
function desk(x: number, z: number, half: number): Piece {
  return {
    x,
    z,
    turn: QUARTER,
    large: true,
    solid: { hx: 0.3, hz: half, top: 0.76 },
    glow: { y: 1.05, z: half - 0.24, power: 1 },
    draw(d) {
      walnut(d, 0.45);
      slab(d, 0, 0.72, 0, 0.3, 0.76, half, 0, { bevel: 0.01 });
      slab(d, -0.02, 0.6, 0, 0.25, 0.72, half - 0.05, 0, flat);
      for (const a of [-0.24, 0.22])
        for (const b of [-half + 0.07, half - 0.07]) slab(d, a, 0, b, 0.026, 0.62, 0.026, 0, flat);
      brass(d);
      for (const b of [-half * 0.6, 0, half * 0.6])
        orb(d, 0.245, 0.66, b, 0.016, { sides: 7, rows: 4 });
      openBook(d, 0.06, 0.76, -0.55, Math.PI, NIGHT);
      openBook(d, 0.02, 0.76, 0.4, Math.PI - 0.15, [0.6, 0.2, 0.12]);
      tableLamp(d, -0.06, 0.76, half - 0.24, [0.05, 0.22, 0.24], HONEY, 1.15);
      brass(d);
      d.tube(hoop(0.08, 0.768, -0.06, 0.05, 16), 0.007, 4);
      rod(d, [0.12, 0.768, -0.02], [0.2, 0.768, 0.05], 0.009, 6);
    },
  };
}

/** Low cabinet with a lamp below the two charts. */
function cabinet(x: number, z: number): Piece {
  return {
    x,
    z,
    large: true,
    more: [{ x: 0.2, z: 0, hx: 0.2, hz: 0.72, top: 0.8 }],
    glow: { x: 0.24, y: 1.2, z: 0.4, power: 1.3 },
    draw(d) {
      walnut(d, 0.55);
      slab(d, 0.2, 0.08, 0, 0.19, 0.76, 0.7, 0, flat);
      slab(d, 0.19, 0, 0, 0.16, 0.08, 0.66, 0, flat);
      slab(d, 0.205, 0.76, 0, 0.205, 0.8, 0.72, 0, { bevel: 0.01 });
      for (const s of [-1, 1]) {
        walnut(d, 0.5 + s * 0.3, 1.14);
        slab(d, 0.392, 0.12, s * 0.345, 0.008, 0.72, 0.32, 0, flat);
        brass(d);
        orb(d, 0.41, 0.44, s * 0.06, 0.016, { sides: 7, rows: 4 });
      }
      tableLamp(d, 0.2, 0.8, 0.4, HONEY as Vec3, EMBER, 1.5);
      brass(d);
      // An old instrument for angles
      const o = d.at(0.2, 0.8, -0.24, 0.3);
      rod(o, [0, 0, 0], [0, 0.12, 0], 0.03, 10);
      o.tube(hoop(0, 0.27, 0, 0.16, 26, [0, 0, 1], [0, 1, 0]), 0.011, 5);
      o.tube(hoop(0, 0.27, 0, 0.12, 22, [0.9, 0, 0.4], [0, 1, 0]), 0.007, 4);
      rod(o, [0, 0.13, -0.09], [0, 0.42, 0.09], 0.009, 5);
      o.use('plaster', GOLD, 0, 0.4);
      orb(o, 0, 0.27, 0, 0.03, { sides: 8, rows: 6 });
    },
  };
}

/** Ladder that runs on the rail of the bookcase. */
function ladder(x: number, z: number): Piece {
  return {
    x,
    z,
    solid: { hx: 0.2, hz: 0.26, top: 1.9 },
    draw(d) {
      const at = (t: number, b: number): Vec3 => [0.18 - 0.2 * t, 2.05 * t, b];
      for (const s of [-1, 1]) {
        walnut(d, 0.5 + s * 0.2, 1.2);
        rod(d, at(0.02, s * 0.2), at(1, s * 0.2), 0.02, 7);
        brass(d);
        rod(d, [0.18, 0.03, s * 0.2 - 0.02], [0.18, 0.03, s * 0.2 + 0.02], 0.035, 10);
      }
      walnut(d, 0.8, 1.2);
      for (let k = 1; k < 7; k++) {
        const [a, y] = at(k / 7, 0);
        slab(d, a, y - 0.01, 0, 0.035, y + 0.01, 0.19, 0, flat);
      }
    },
  };
}
