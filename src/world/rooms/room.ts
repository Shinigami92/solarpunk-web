import type { Design } from '../architecture/styles.ts';
import type { Lot } from '../plan/buildings.ts';
import type { Random } from '../random.ts';
import type { Vec3 } from '../surface.ts';
import type { Paint } from '../architecture/elements.ts';
import type { Draft } from '../towers/draft.ts';
import type { RoomKind } from './houses.ts';

/** Thickness of the outer walls of open houses. */
export const WALL = 0.42;
/** The floor lies as high as the doorstep. */
export const STEP = 0.05;
export const STOREY = 3.4;
/** Free width of the door, and height of its frame. */
export const DOOR = { width: 1.7, leaf: 1.24, height: 2.1 } as const;

/**
 * The inside of an open house. All furniture uses its frame: x points to the street, z along the
 * front, and y is the height above the floor. The front wall has the door and the windows.
 */
export interface Room {
  kind: RoomKind;
  lot: Lot;
  /** Back and front wall. */
  x0: number;
  x1: number;
  /** Side walls. */
  z0: number;
  z1: number;
  /** Height of the ceiling. */
  height: number;
  storeys: 1 | 2;
  door: { z: number; half: number; /** Side to which the open leaf stands. */ hand: -1 | 1 };
  /** Openings in the front wall, without the door. */
  windows: readonly { z: number; half: number; low: number; high: number }[];
}

/** Warm air that rises from something hot or wet. */
export interface Steam {
  x?: number;
  y: number;
  z?: number;
  /** Radius of the place that it rises from. */
  over: number;
  /** Width of a cloud, and how high it gets until it is gone. */
  wide: number;
  tall: number;
}

/** One thing in a room, in its own frame: it looks along x. */
export interface Piece {
  x: number;
  z: number;
  /** Height of its foot, for things on walls and ceilings. */
  y?: number;
  turn?: number;
  /** Half its size on the floor and its height, if the player bumps into it. */
  solid?: { hx: number; hz: number; top: number; bottom?: number; walkable?: boolean };
  /** More boxes for shapes that one box doesn't fit, in the frame of the piece. */
  more?: readonly {
    x: number;
    z: number;
    turn?: number;
    hx: number;
    hz: number;
    top: number;
    bottom?: number;
    walkable?: boolean;
  }[];
  /** Lamp light that it gives to the room, measured from its own place. */
  glow?: { x?: number; y: number; z?: number; power: number };
  steam?: Steam;
  /** Large shapes that have to be seen from the other side of the street. */
  large?: boolean;
  draw(d: Draft, rng: Random): void;
}

/** How the walls, the floor and the ceiling of a room are made. */
export interface Finish {
  wall: Paint;
  /** The lower part of the walls. */
  dado?: { paint: Paint; height: number };
  floor: Paint;
  ceiling: Paint;
  beams: boolean;
  trim: Paint;
}

/** Somebody who spends the day in a room. They look along the x axis of their turn, as things do. */
export interface Person {
  x: number;
  z: number;
  /** Height of the ground below their feet. A seat that fits is 0.46 m above it. */
  y?: number;
  turn: number;
  /** `talk` is for those who stand together and take turns. */
  does: 'stand' | 'sit' | 'tend' | 'talk';
  /** At home here, always present, and has something to tell. One in every room. */
  host?: boolean;
  /** Lets others walk through, where they would close a narrow way. */
  soft?: boolean;
}

export interface RoomPlan {
  finish: Finish;
  pieces: Piece[];
  people?: readonly Person[];
}

/** Every kind of room is made by one of these. The random numbers are its own. */
export type Furnish = (room: Room, rng: Random) => RoomPlan;

/** Position along the front of a bay, as in `drawCells` with its tight corners. */
export function baysOf(d: Design): { from: number; bay: number } {
  const from = -d.hw + (d.trellis < 0 ? 1.95 : d.corners[0] + 0.15);
  const to = d.hw - (d.trellis > 0 ? 1.95 : d.corners[1] + 0.15);
  return { from, bay: (to - from) / d.bays };
}

/** How deep the rooms are. What lies behind them stays closed. */
const DEPTH: Record<RoomKind, number> = {
  cafe: 8.4,
  library: 11.5,
  bakery: 8,
  pottery: 9,
  workshop: 11,
  music: 8,
  seeds: 10,
  study: 9,
  home: 8.5,
  school: 10,
  kitchen: 10,
  herbs: 8,
  bath: 11,
  theatre: 12,
  sails: 12,
  farm: 11,
  stars: 10.5,
  glass: 10,
  swap: 10,
  print: 10,
  radio: 9.5,
  toys: 10,
};

export function measureRoom(d: Design): Room {
  const { lot, hw, hd } = d;
  if (!lot.room) throw new Error('This house is not open.');
  const { from, bay } = baysOf(d);
  const storeys = storeysOf(lot);
  const wide = Math.min(bay - 0.45, 3.4);
  const windows: Room['windows'][number][] = [];
  const shop = lot.district !== 'wetlands' && lot.district !== 'terraces';
  for (let b = 0; b < d.bays; b++) {
    if (b === d.door) continue;
    const low = (shop ? 0.35 : 0.6) - STEP;
    // The front is drawn from left to right, and z runs the other way.
    const z = -(from + bay * (b + 0.5));
    windows.push({ z, half: wide / 2 - 0.12, low, high: low + (shop ? 2.55 : 2.2) - 0.12 });
  }
  const x1 = hd - WALL;
  const doorZ = -(from + bay * (d.door + 0.5));
  return {
    kind: lot.room,
    lot,
    // The frames of a glazed back stand out of its wall a little.
    x0: Math.max(-hd + WALL + 0.05, x1 - DEPTH[lot.room]),
    x1,
    z0: -hw + WALL,
    z1: hw - WALL,
    height: storeys * STOREY - 0.22 - STEP,
    storeys,
    door: { z: doorZ, half: DOOR.width / 2, hand: doorZ > 0 ? 1 : -1 },
    windows,
  };
}

/** A library needs galleries, so it takes two floors. */
export const storeysOf = (lot: Lot): 1 | 2 => (lot.room === 'library' && lot.floors > 2 ? 2 : 1);

/** From the frame of a room to the world. */
export const toWorld = ({ lot }: Pick<Room, 'lot'>, [x, y, z]: Vec3): Vec3 => {
  const c = Math.cos(lot.facing);
  const s = Math.sin(lot.facing);
  return [lot.x + x * c - z * s, lot.y + STEP + y, lot.z + x * s + z * c];
};
