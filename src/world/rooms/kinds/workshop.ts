import { paint } from '../../architecture/elements.ts';
import type { Paint } from '../../architecture/elements.ts';
import type { Random } from '../../random.ts';
import { ACCENTS, bicycle } from '../../street/small.ts';
import type { Vec3 } from '../../surface.ts';
import { board, hangingPlant, houseplant, picture, rug, sconce, sofa } from '../furniture.ts';
import type { Finish, Furnish, Piece, Room } from '../room.ts';
import { bikeWall, parked, stand, wheelBench } from './workshop-bikes.ts';
import {
  batteries,
  bladeWall,
  currentBench,
  helix,
  hungRotor,
  longBlade,
  panels,
  rotor,
} from './workshop-current.ts';
import { cycle } from './workshop-cycle.ts';
import {
  canoe,
  cargoBike,
  drillPress,
  ladder,
  lumber,
  mendedChair,
  tyreRack,
} from './workshop-machines.ts';
import {
  courses,
  cupboard,
  emblem,
  kidsTable,
  longTable,
  purlin,
  ready,
  sewing,
  share,
  store,
  teaTable,
  toolBench,
  tools,
  trolley,
} from './workshop-places.ts';
import { LEFT, Site } from './workshop-site.ts';
import type { Plan } from './workshop-site.ts';
import { UP, beams, posed, stool } from './workshop-things.ts';
import { BOARD } from './workshop-tools.ts';
import { joinery } from './workshop-wood.ts';

const IVORY: Vec3 = [0.85, 0.82, 0.74];

/** Colours of one workshop. */
interface Dyes {
  /** The lamps above the work, and the lower part of the walls. */
  lamp: Vec3;
  dado: Vec3;
  /** All others, in an own order for each house. */
  tints: readonly Vec3[];
}

const LAMPS: readonly Vec3[] = [
  [0.1, 0.27, 0.2],
  [0.08, 0.16, 0.3],
  [0.42, 0.13, 0.08],
];
const DADOS: readonly Vec3[] = [
  [0.13, 0.3, 0.27],
  [0.3, 0.36, 0.2],
  [0.16, 0.24, 0.36],
];

function dyesOf(rng: Random): Dyes {
  const tints = [...ACCENTS];
  for (let k = tints.length - 1; k > 0; k--) {
    const n = rng.int(0, k);
    [tints[k], tints[n]] = [tints[n]!, tints[k]!];
  }
  return { lamp: rng.pick(LAMPS), dado: rng.pick(DADOS), tints };
}

/** Brick as it comes from the kiln, and brick with many coats of whitewash. */
const BRICK = paint('brick', [1.6, 2.05, 2.4], 0.1);
const WHITEWASH = paint('brick', [1.75, 3.2, 4.4], 0.1);

const finishOf = (wall: Paint, { dado }: Dyes): Finish => ({
  wall,
  dado: { paint: paint('plaster', dado, 0.1), height: 1.0 },
  floor: paint('timber', [1.26, 1.28, 1.16], 0.1),
  ceiling: paint('plaster', [1.05, 1.02, 0.95], 0.1),
  // It has its own beams, which carry more.
  beams: false,
  trim: paint('beam', [0.95, 0.74, 0.54], 0.12),
});

/**
 * People mend bicycles and everything else here. A large house has a hall with many corners, and
 * the one in the quarter of wind and sun builds rotors.
 */
export const workshop: Furnish = (room, rng) => {
  const dyes = dyesOf(rng);
  if (room.z1 - room.z0 < 17) return { finish: finishOf(WHITEWASH, dyes), ...den(room, dyes) };
  const wind = room.lot.district === 'energy';
  return { finish: finishOf(wind ? WHITEWASH : BRICK, dyes), ...hall(room, dyes, wind) };
};

/** Tools, slate and spare parts along the back wall, up to the corner. */
function backWall(site: Site, boards: readonly number[], tint: Vec3): void {
  const { side, far } = site;
  const { x0 } = site.room;
  const half = (boards.length * BOARD) / 2;
  site.add(tools(x0, site.at(0), boards), toolBench(x0 + 0.38, site.at(0), half - 0.05, tint));
  for (let k = 0; k < boards.length; k++)
    site.light(x0 + 1.05, site.at((k - (boards.length - 1) / 2) * 1.7), 2.12, 1.9);
  const slate = half + 1.2;
  site.add(board(x0 + 0.005, 1.72, site.at(slate), 0, 1.7, 1.2, courses));
  site.light(x0 + 0.85, site.at(slate), 2.45, 1.4);
  const free = Math.abs(far - site.at(slate + 1));
  // A bench around the corner needs its place too.
  const long = free > 3 ? free - 1.75 : free - 0.1;
  const shelf = site.at(slate + 1 + long / 2);
  site.add(store(x0, shelf, 0, long / 2));
  if (long < 3) return site.light(x0 + 1.3, shelf, 2.3);
  for (const k of [-1, 1]) site.light(x0 + 1.25, shelf + (k * long) / 4, 2.3);
  site.add({
    x: x0 + 1.02,
    z: shelf + side * 0.9,
    solid: { hx: 0.1, hz: 0.24, top: 0.9 },
    draw: (d) => ladder(d, 2.4, 0.56),
  });
}

/** The long table with its stools and lamps. */
function table(site: Site, x: number, z: number, tints: readonly Vec3[]): void {
  site.add(longTable(x, z, tints[2]!));
  for (const k of [-1, 0, 1])
    for (const s of [-1, 1])
      site.add(stool(x + k * 1.05, z + s * 0.86, 0.46, k ? undefined : tints[s + 1]));
  for (const k of [-1, 1]) site.light(x + k * 0.85, z, 1.92, 2.2, tints[1], 0.23);
}

/** Sofa, rug and samovar in the corner by the window. */
function tea(site: Site, tints: readonly Vec3[], picked: Vec3): void {
  const { side, far, farTurn, room } = site;
  const { x1 } = room;
  const [x, z] = [x1 - 2.2, far - side * 1.75];
  site.add(rug(x, z, 1.35, 1.15, [0.72, 0.34, 0.2]));
  site.add(sofa(x, far - side * 0.43, farTurn, 0.9, tints[0]!));
  site.add(teaTable(x, z + side * 0.1));
  site.add(stool(x - 0.85, z - side * 0.45, 0.46, tints[2]), stool(x + 0.75, z - side * 0.6));
  site.add(cupboard(x1 - 0.55, far - side * 0.26, farTurn, tints[2]!));
  site.light(x, z, 1.95, 2, tints[0], 0.23);
  site.add(picture(x - 0.35, 1.75, far, farTurn, 0.85, 0.65));
  site.add(picture(x + 0.45, 1.8, far, farTurn, 0.5, 0.7));
  site.add(houseplant(x - 1.42, far - side * 0.42, 1.35, picked));
  site.add(hangingPlant(room, x1 - 0.34, far - side * 3.4, 2.05, tints[3]!));
}

function hall(room: Room, { lamp: shade, tints }: Dyes, wind: boolean): Plan {
  const { x0, x1 } = room;
  const site = new Site(room, shade);
  const { side, far, farTurn } = site;
  const [, b, c, , f] = tints as [Vec3, Vec3, Vec3, Vec3, Vec3];
  const rows = Math.round((room.z1 - room.z0) / 2.9);

  site.add(beams(room, rows, 0.1, 0.24, [0.74, 0.58, 0.43]));
  const post = Math.abs(far - site.at(6));
  const posts = [site.at(-2.4), site.at(6 + (post > 5 ? 0.6 : 0))];
  site.add(purlin(room, x0 + 5.3, posts, wind ? undefined : site.at(-3.95)));
  backWall(site, wind ? [2, 1] : [0, 1, 2], b);
  site.add(share(x0 + 3.7, site.at(-0.1), shade));
  site.add(emblem(x1 - 3.1, site.at(0), side * 0.13, [shade, [0.9, 0.52, 0.1]]));

  // The long table where people mend things together
  const [tx, tz] = [x0 + 5.85, site.at(3.9)];
  table(site, tx, tz, tints);
  site.add(trolley(x0 + 2.3, site.at(wind ? 4.1 : 5), side * 0.3));
  site.add(ready(x1 - 0.21, site.at(3.6)));
  site.add(kidsTable(x1 - 1.95, site.at(3.35), tints));
  site.add(rug(x1 - 1.95, site.at(3.35), 0.95, 0.95, [0.3, 0.42, 0.46]));
  site.light(x1 - 1.95, site.at(3.35), 2.05, 1.8, c);

  // Current from sun and wind, in the corner behind the shelves
  site.add(currentBench(x0 + 2, far - side * 0.36, farTurn, true));
  site.light(x0 + 2, far - side, 2.15);
  const [rx, rz] = [x0 + 4.05, far - side * 3];
  site.add({
    x: rx,
    z: rz,
    turn: -side * 0.62,
    large: true,
    solid: { hx: 0.42, hz: 0.42, top: 1.5 },
    draw: rotor,
  });
  site.light(rx + 0.6, rz + side * 0.5, 2.42);
  site.add(panels(x0 + 5.3, far, farTurn));
  tea(site, tints, f);

  const { people } = site;
  people.push(
    { x: tx - 1.05, z: tz - 0.86, turn: LEFT, does: 'sit' },
    { x: tx + 1.05, z: tz + 0.86, turn: -LEFT, does: 'sit' },
    { x: rx + 1.65, z: rz - side * 1.05, turn: side * 0.8, does: 'talk' },
    { x: rx + 2.25, z: rz - side * 0.43, turn: side * 0.8 - Math.PI, does: 'talk' },
  );
  if (wind) rotors(site, tints);
  else {
    // Cloth is mended at the window between the children and the tea.
    site.add(sewing(x1 - 0.42, site.at(7.2), side, b), stool(x1 - 1.15, site.at(7.2)));
    people.push({ x: x1 - 1.15, z: site.at(7.2), turn: 0, does: 'sit' });
    bicycles(site, tints, shade);
  }
  return site.plan();
}

/** Bicycles on stands and on the wall, and a joiner in the last corner. */
function bicycles(site: Site, tints: readonly Vec3[], shade: Vec3): void {
  const { side, near, nearTurn, room } = site;
  const { x0, x1, height } = room;
  const [a, b, c, e, f] = tints as [Vec3, Vec3, Vec3, Vec3, Vec3];
  const [bx, bz] = [x1 - 2.4, site.at(-3.9)];
  site.add(stand(bx, bz, side * (LEFT + 0.12), b, (d, rng) => bicycle(d, rng, 0)));
  site.people.push({
    x: bx - 0.72,
    z: bz - side * 0.2,
    turn: 0.1 * side,
    does: 'stand',
    host: true,
  });
  site.add(
    stand(x0 + 4.85, site.at(-5.3), side * 0.5, e, (d) =>
      cycle(d, { tint: IVORY, drop: true, front: false }),
    ),
  );
  site.light(bx - 0.4, bz, 2.3);
  site.light(x0 + 4.7, site.at(-5.2), 2.3);
  site.add(wheelBench(x0 + 0.34, site.at(-4.7)), stool(x0 + 1.02, site.at(-4.4)));
  site.light(x0 + 0.95, site.at(-4.8), 2.12);
  site.add({
    x: x0 + 3.4,
    z: site.at(-2.75),
    large: true,
    solid: { hx: 0.98, hz: 0.24, top: 1.5 },
    draw: (d, rng) => tyreRack(d, rng, 0.95),
  });
  site.add({
    x: x1 - 1.95,
    z: site.at(-7.35),
    turn: side * (LEFT - 0.08),
    large: true,
    solid: { hx: 1.42, hz: 0.31, top: 0.95 },
    draw: (d, rng) => cargoBike(d, rng, a),
  });
  site.light(x1 - 2.7, site.at(-7.7), 2.3);
  site.add(parked(x0 + 6.8, site.at(-7.75), 0, [e, c, a]));
  site.add(bikeWall(x0 + 6.25, near, nearTurn, [f, IVORY]));
  for (const k of [-1, 1]) site.add(sconce(x0 + 6.25 + k * 2.15, 2.2, near, nearTurn, 1.1));
  site.add(childsBike(x1 - 1.15, near + side * 0.42, c));

  site.add({
    x: x0,
    z: near + side * 1.45,
    large: true,
    more: [{ x: 0.21, z: 0, hx: 0.21, hz: 1.25, top: 2.1 }],
    draw: (d, rng) => lumber(d, rng, 1.25),
  });
  site.add(joinery(x0 + 2.35, near + side * 2.95));
  site.add({
    x: x0 + 3.2,
    z: near + side * 0.42,
    turn: nearTurn,
    solid: { hx: 0.27, hz: 0.27, top: 1.75 },
    draw: (d) => drillPress(d, shade),
  });
  site.add({
    x: x0 + 4,
    z: near + side * 1.9,
    turn: 0.8,
    solid: { hx: 0.26, hz: 0.24, top: 0.9 },
    draw: (d) => mendedChair(d, b),
  });
  site.light(x0 + 2.35, near + side * 2.9, 2.15);
  site.light(x0 + 1, near + side, 2.4, 1.4);
  site.add({ x: x0 + 4.4, z: site.at(-6.6), large: true, draw: (d) => canoe(d, 2.24, height) });
}

/** Rotors of all sizes, their blades, and batteries that keep what they make. */
function rotors(site: Site, tints: readonly Vec3[]): void {
  const { side, near, nearTurn, room } = site;
  const { x0, x1, height } = room;
  const [a, , , e] = tints as [Vec3, Vec3, Vec3, Vec3];
  const [hx, hz] = [x1 - 2.2, site.at(-3.7)];
  site.add(helix(hx, hz, 0.4, a));
  site.people.push({ x: hx - 0.85, z: hz, turn: 0, does: 'stand', host: true });
  site.light(hx - 0.6, hz, 2.4, 2.1);
  site.add(helix(x1 - 1.1, near + side * 0.8, 1.7, e));
  site.light(x1 - 1.9, near + side * 1.5, 2.45, 1.8);
  site.add(longBlade(x0 + 6.2, site.at(-6.1), side * 0.12));
  site.light(x0 + 6.2, site.at(-6.1), 2.3, 2.1);
  site.add(batteries(x0, site.at(-3.6), 0, 1.35));
  site.light(x0 + 1.2, site.at(-3.6), 2.25);
  // Whoever pedals here fills one of them.
  site.add(
    stand(x0 + 2.75, site.at(-3.5), side * 0.3, a, (d) =>
      cycle(d, { tint: IVORY, low: true, front: false }),
    ),
  );
  site.light(x0 + 3, site.at(-3.6), 2.3);
  site.add(bladeWall(x0 + 5.6, near, nearTurn, 2.2));
  for (const k of [-1, 1]) site.add(sconce(x0 + 5.6 + k * 2.6, 2.1, near, nearTurn, 1.2));
  site.add({
    x: x0,
    z: near + side * 1.4,
    large: true,
    more: [{ x: 0.21, z: 0, hx: 0.21, hz: 1.2, top: 2.1 }],
    draw: (d, rng) => lumber(d, rng, 1.2),
  });
  site.add(joinery(x0 + 2.35, near + side * 2.6));
  site.light(x0 + 2.35, near + side * 2.6, 2.15);
  site.add({
    x: x0 + 1.75,
    z: near + side * 0.42,
    turn: nearTurn,
    solid: { hx: 0.27, hz: 0.27, top: 1.75 },
    draw: (d) => drillPress(d, e),
  });
  site.add({ x: x0 + 5.6, z: site.at(-3.9), large: true, draw: (d) => hungRotor(d, 2.38, height) });
}

/** The small workshop has one table, the tools, spare parts and a wall of bicycles. */
function den(room: Room, { lamp: shade, tints }: Dyes): Plan {
  const { x0, x1 } = room;
  const site = new Site(room, shade);
  const { side, far, near, farTurn, nearTurn } = site;
  const [a, b, c, e, f] = tints as [Vec3, Vec3, Vec3, Vec3, Vec3];
  const middle = (x0 + x1) / 2;

  site.add(beams(room, 4, 0.1, 0.24, [0.74, 0.58, 0.43]));
  site.add(purlin(room, middle - 0.2, [site.at(-2.3)], site.at(-3.9)));
  backWall(site, [1, 0], b);

  // The long table, with a bench for current behind it
  const [tx, tz] = [middle + 0.1, site.at(3.45)];
  table(site, tx, tz, [a, a, c, e, f]);
  site.add(currentBench(tx, far - side * 0.36, farTurn, false));
  site.light(tx, far - side * 0.95, 2.2);

  // An armchair for those who wait, in the corner by the window
  site.add(rug(x1 - 1.55, far - side * 1.05, 1.05, 0.85, [0.72, 0.34, 0.2]));
  site.add(sofa(x1 - 1.95, far - side * 0.43, farTurn, 0.36, a));
  site.add(cupboard(x1 - 0.55, far - side * 0.26, farTurn, e));
  site.add(picture(x1 - 1.95, 1.75, far, farTurn, 0.6, 0.75));
  site.add(sconce(x1 - 1.3, 1.75, far, farTurn, 1.1));
  site.add(sewing(x1 - 0.42, site.at(3.2), -side as -1 | 1, b), stool(x1 - 1.15, site.at(3.2)));
  site.add(hangingPlant(room, x1 - 0.34, site.at(4.55), 2.05, e));
  site.add(emblem(x1 - 3, site.at(0), side * 0.13, [shade, [0.9, 0.52, 0.1]]));

  site.add(share(x0 + 3.5, site.at(-0.1), shade));
  site.add(trolley(x0 + 2.2, site.at(2.9), side * 0.3));

  // Bicycles
  const [bx, bz] = [x1 - 2.1, site.at(-3.35)];
  site.add(parked(middle + 0.1, site.at(-3.65), 0, [e, a]));
  site.add(stand(bx, bz, side * (LEFT + 0.12), b, (d, rng) => bicycle(d, rng, 0)));
  site.light(bx - 0.4, bz, 2.3);
  site.add(wheelBench(x0 + 0.34, near + side * 1.35));
  site.light(x0 + 0.95, near + side * 1.4, 2.12);
  site.add(bikeWall(middle, near, nearTurn, [f, IVORY]));
  for (const k of [-1, 1]) site.add(sconce(middle + k * 2.1, 2.2, near, nearTurn, 1.1));
  site.add({
    x: middle - 1.5,
    z: site.at(-2.35),
    large: true,
    solid: { hx: 0.78, hz: 0.24, top: 1.5 },
    draw: (d, rng) => tyreRack(d, rng, 0.75),
  });
  site.add(houseplant(x1 - 0.45, near + side * 0.45, 1.3, c));

  site.people.push(
    { x: tx - 2.1, z: tz, turn: 0, does: 'stand', host: true },
    { x: tx, z: tz - 0.86, turn: LEFT, does: 'sit' },
    { x: tx + 1.05, z: tz - side * 0.86, turn: side * LEFT, does: 'sit' },
    { x: x0 + 1.08, z: site.at(-0.7), turn: Math.PI, does: 'stand' },
  );
  return site.plan();
}

/** For a child, and ready to go. */
function childsBike(x: number, z: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn: Math.PI - 0.1,
    solid: { hx: 0.55, hz: 0.18, top: 0.66 },
    draw: (d) => posed(d, [0, 0, 0], [1, 0, 0], UP, (own) => cycle(own, { tint, low: true }), 0.66),
  };
}
