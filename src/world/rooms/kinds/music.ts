import { paint } from '../../architecture/elements.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec3 } from '../../surface.ts';
import {
  board,
  hangingPlant,
  houseplant,
  pendant,
  picture,
  rug,
  sconce,
  wallBench,
} from '../furniture.ts';
import type { Finish, Furnish, Room } from '../room.ts';
import {
  celloBench,
  dryingRail,
  luthierBench,
  luthierWall,
  stages,
  tonewood,
  varnishTable,
} from './music-craft.ts';
import {
  cases,
  celloStand,
  chimesAt,
  drums,
  family,
  guitarStand,
  hang,
  harpAt,
  mobile,
  notes,
  pianoAt,
  pianoSeat,
  ripples,
  seat,
  sheetShelves,
  sideboard,
  stage,
  tune,
  waveWall,
} from './music-places.ts';
import { LEFT, Site } from './workshop-site.ts';
import { beams, stool } from './workshop-things.ts';

/** Colours of one house. */
interface Look {
  wall: Vec3;
  dado: Vec3;
  /** Arch behind the instruments, the line around it, and the piano. */
  arch: Vec3;
  /** Board with the tools. Dark steel has to show on it. */
  board: Vec3;
  line: Vec3;
  piano: Vec3;
  lamp: Vec3;
}

const MAKER: Look = {
  wall: [1.02, 0.9, 0.7],
  dado: [0.1, 0.25, 0.23],
  arch: [0.045, 0.16, 0.15],
  board: [0.62, 0.52, 0.32],
  line: [0.86, 0.5, 0.12],
  piano: [0.055, 0.2, 0.19],
  lamp: [0.08, 0.24, 0.2],
};
const SCHOOL: Look = {
  wall: [0.96, 0.92, 0.8],
  dado: [0.34, 0.16, 0.12],
  arch: [0.07, 0.11, 0.24],
  board: [0.42, 0.52, 0.5],
  line: [0.85, 0.42, 0.14],
  piano: [0.62, 0.3, 0.07],
  lamp: [0.1, 0.15, 0.32],
};

const finishOf = ({ wall, dado }: Look): Finish => ({
  wall: paint('plaster', wall, 0.08),
  dado: { paint: paint('plaster', dado, 0.08), height: 0.9 },
  floor: paint('timber', [1.7, 1.66, 1.48], 0.1),
  ceiling: paint('plaster', [1.05, 1.02, 0.95], 0.08),
  // It has its own beams, which are lighter.
  beams: false,
  trim: paint('beam', [1.15, 0.92, 0.68], 0.1),
});

/** One end of the room, from the door to a side wall. */
interface End {
  /** Points from the door to the wall. */
  s: -1 | 1;
  /** Distance from the wall to a place in front of it. */
  off(k: number): number;
  /** Middle of its window. */
  window: number;
  /** Turn of things that stand at the wall. */
  turn: number;
}

function endOf(room: Room, s: -1 | 1): End {
  const wall = s > 0 ? room.z1 : room.z0;
  const window = room.windows.find(({ z }) => (z - room.door.z) * s > 0);
  return {
    s,
    off: (k) => wall - s * k,
    window: window?.z ?? wall - s * 1.8,
    turn: -s * LEFT,
  };
}

/**
 * Somebody builds instruments here and teaches how to play them. At the canals the workshop has the
 * larger part of the room, and in the centre the school.
 */
export const music: Furnish = (room, rng) => {
  const maker = room.lot.district === 'canals';
  const look = maker ? MAKER : SCHOOL;
  const site = new Site(room, look.lamp);
  const { x0 } = room;
  const tints = [...ACCENTS];
  for (let k = tints.length - 1; k > 0; k--) {
    const n = rng.int(0, k);
    [tints[k], tints[n]] = [tints[n]!, tints[k]!];
  }
  site.add(beams(room, 5, 0.075, 0.17, [0.96, 0.78, 0.6]));
  site.add(family(x0, site.at(0), look.arch, look.line));
  site.add(sideboard(x0 + 0.24, site.at(0), 1.45, look.piano));
  for (const k of [-1, 1]) site.light(x0 + 1, site.at(k * 0.95), 2.4, 1.9);
  // Whoever comes in may play the first note.
  site.add(ripples(x0 + 3.5, site.at(0), 5), hang(x0 + 3.5, site.at(0)));

  const [far, near] = [endOf(room, site.side), endOf(room, -site.side as -1 | 1)];
  craft(site, maker ? far : near, look, maker);
  if (maker) lesson(site, near, look, tints);
  else school(site, far, look, tints);
  return { finish: finishOf(look), ...site.plan() };
};

/** The benches, the wood and the fresh violins in the window. */
function craft(site: Site, end: End, look: Look, large: boolean): void {
  const { x0, x1 } = site.room;
  const { s, off, turn, window } = end;
  const half = 1.3;
  const x = x0 + (large ? 3.7 : 3.6);
  site.add(luthierBench(x, off(0.37), turn, half, look.lamp));
  site.add(luthierWall(x, off(0), turn, half, look.board));
  for (const k of [-0.7, 0.7]) site.light(x + k, off(0.95), 2.2, 1.9);
  const bench = off(large ? 2.35 : 2.15);
  site.add(celloBench(x + 0.1, bench, turn, look.lamp));
  site.light(x + 0.1, bench, 2.0, 2.2);
  site.people.push({ x: x + 0.05, z: off(1.35), turn, does: 'stand', host: true });
  site.add(tonewood(x0 + 0.44, off(large ? 1.15 : 1.1), 0, 0.85));
  site.light(x0 + 1.25, off(1.2), 2.4, 1.4);
  if (large) {
    // A customer wants to see how the cello grows.
    site.people.push({ x: x - 0.35, z: off(3.3), turn: turn + Math.PI, does: 'stand' });
    site.add(stages(x0, site.at(3.02), 0, 0.95, look.arch));
    site.add(wallBench(x0 + 0.27, site.at(2.8), 0, 0.72, [0.5, 0.22, 0.12]));
    site.add(guitarStand(x0 + 0.42, site.at(3.85), 0, [0.1, 0.32, 0.3]));
    // Two that will be picked up today stand between the door and the window.
    site.add(cases(x1, site.at(1.37), Math.PI, [ACCENTS[1]!, ACCENTS[0]!]));
    site.light(x0 + 0.95, site.at(3.02), 2.45, 1.5);
    site.add(houseplant(x1 - 0.42, off(0.42), 1.45, ACCENTS[1]!));
    site.add(picture(x1 - 1, 1.7, off(0), turn, 0.6, 0.8));
  } else site.add(houseplant(x1 - 0.42, off(0.42), 1.3, ACCENTS[0]!));
  site.add(dryingRail(site.room, x1 - 0.62, window, 1.15, 7));
  site.add(varnishTable(x1 - 0.42, window - s * 0.1, Math.PI, ACCENTS[2]!));
  site.add(stool(x1 - 1.08, window - s * 0.25, 0.46, look.lamp));
}

/** Piano, and a rug with a few chairs for those who learn at the maker's. */
function lesson(site: Site, end: End, look: Look, tints: readonly Vec3[]): void {
  const { x0, x1, height } = site.room;
  const { s, off, turn, window } = end;
  const [a, b, c, e, f] = tints as [Vec3, Vec3, Vec3, Vec3, Vec3];
  const piano = x0 + 2.75;
  site.add(pianoAt(piano, off(0.34), turn, look.piano));
  site.add(pianoSeat(piano, off(1.12), [0.6, 0.2, 0.12]));
  site.people.push({ x: piano, z: off(1.12), turn: turn + Math.PI, does: 'sit' });
  site.add(waveWall(x0 + 5.55, off(0), turn, 1.45));
  concerts(site, piano, off(0), turn);
  site.add(wallBench(x0 + 5.3, off(0.27), turn, 1.15, a));
  site.light(x0 + 5.3, off(0.95), 2.3, 1.6);
  site.light(piano, off(1.1), 2.35, 1.8);

  const [rx, rz] = [x0 + 4.4, off(2.25)];
  site.add(rug(rx, rz, 1.35, 1.0, [0.62, 0.24, 0.14]));
  ring(site, rx, rz, 1.0, [s * 0.35, s * 1.3, -s * 1.9], [b, e, f], c);
  site.add(pendant(site.room, rx, rz, 1.95, look.line, 2.2));
  site.add(sheetShelves(x0 + 0.17, off(0.95), 0, 0.8));
  site.add(houseplant(x0 + 0.45, off(2.05), 1.1, c));

  // Harp and cello are the first that people see in the window.
  site.add(harpAt(x1 - 0.75, window + s * 0.35, -s * 0.5, 0, VARNISH_HARP));
  site.add(celloStand(x1 - 0.62, window - s * 0.75, s * 0.35, 0, look.lamp));
  site.add(drums(x1 - 0.55, off(0.5), -s * 2.2, [a, b, c, e]));
  site.add(hangingPlant(site.room, x1 - 0.34, window - s * 1.5, 2.1, e));
  site.add(mobile(x0 + 2.6, off(2.6), height, [b, c, a, e]));
}

/** Three pictures above the piano. */
function concerts(site: Site, x: number, z: number, turn: number): void {
  for (const [k, high] of [0.5, 0.66, 0.5].entries())
    site.add(picture(x + (k - 1) * 0.62, 1.95 + (k === 1 ? 0.05 : 0), z, turn, 0.46, high));
}

const VARNISH_HARP: Vec3 = [0.5, 0.17, 0.05];

/** Chairs around a middle, each with its notes. The last one is taken. */
function ring(
  site: Site,
  x: number,
  z: number,
  r: number,
  angles: readonly number[],
  tints: readonly Vec3[],
  stand: Vec3,
): void {
  angles.forEach((angle, k) => {
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const look = angle + Math.PI;
    site.add(seat(x + cos * r, z + sin * r, look, tints[k % tints.length]!));
    // Two neighbours share a stand, so that people still see each other.
    if (k % 2 === 0) {
      const next = angles[k + 1] ?? angle;
      const [a, q] = [(angle + next) / 2, r - 0.62];
      site.add(notes(x + Math.cos(a) * q, z + Math.sin(a) * q, a + Math.PI, stand));
    }
    if (k === angles.length - 1)
      site.people.push({ x: x + cos * r, z: z + sin * r, turn: look, does: 'sit' });
  });
}

/** Place for a small orchestra, with a stage at the window. */
function school(site: Site, end: End, look: Look, tints: readonly Vec3[]): void {
  const { x0, x1, height } = site.room;
  const { s, off, turn, window } = end;
  const [a, b, c, e, f] = tints as [Vec3, Vec3, Vec3, Vec3, Vec3];
  // Stage in the corner by the window
  const [px, pz] = [x1 - 1.75, off(1.75)];
  site.add(stage(px, pz, 1.4, look.dado));
  const high = 0.16;
  site.add(harpAt(px + 0.6, pz + s * 0.55, -s * 2.2, high, VARNISH_HARP));
  site.add(celloStand(px + 0.62, pz - s * 0.6, s * 2.6, high, look.lamp));
  site.add(seat(px - 0.45, pz + s * 0.35, Math.PI + s * 0.6, b, undefined, high));
  site.add(notes(px - 1.0, pz - s * 0.05, Math.PI + s * 0.6, c, high));
  site.people.push({
    x: px - 0.45,
    z: pz + s * 0.35,
    y: high,
    turn: Math.PI + s * 0.6,
    does: 'sit',
  });
  site.light(px, pz, 2.3, 2.4, look.line, 0.23);

  // Piano beside the stage
  const piano = x0 + 2.6;
  site.add(pianoAt(piano, off(0.34), turn, look.piano));
  site.add(pianoSeat(piano, off(1.12), [0.14, 0.2, 0.42]));
  site.people.push({ x: piano, z: off(1.12), turn: turn + Math.PI, does: 'sit' });
  site.add(waveWall(px - 0.2, off(0), turn, 1.75));
  concerts(site, piano, off(0), turn);
  site.light(piano, off(1.1), 2.35, 1.8);

  // The class sits in a half circle and looks at the stage.
  const [rx, rz] = [x0 + 3.45, off(4.3)];
  site.add(rug(rx, rz, 1.5, 1.15, [0.2, 0.32, 0.42]));
  ring(site, rx, rz, 1.35, [-s * 2.7, -s * 1.95, -s * 1.2, -s * 0.45], [e, f, a, b], c);
  site.add(pendant(site.room, rx, rz, 1.95, look.line, 2.4));

  // Notes, a slate with a tune, and drums along the back wall
  site.add(sheetShelves(x0 + 0.17, site.at(2.75), 0, 0.72));
  site.add(board(x0 + 0.005, 1.72, site.at(4.55), 0, 1.6, 1.15, tune));
  site.light(x0 + 0.9, site.at(4.5), 2.4, 1.5);
  site.add(drums(x0 + 0.35, site.at(4.65), 0, [a, b, c, e]));
  site.add(chimesAt(x0 + 0.35, site.at(5.85), s * 0.35, look.lamp));
  site.add(hangingPlant(site.room, x1 - 0.34, window - s * 1.6, 2.1, e));
  site.add(sconce(piano + 1.15, 1.95, off(0), turn, 1));
  site.add(mobile(x0 + 1.9, off(2.9), height, [b, c, a, e]));
  site.add(houseplant(x1 - 0.36, off(0.36), 1.2, c));
}
