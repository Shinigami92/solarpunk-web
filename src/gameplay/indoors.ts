import type { Lot } from '../world/plan/buildings.ts';
import { lerp, smoothstep } from '../world/random.ts';
import type { RoomKind } from '../world/rooms/houses.ts';
import { planRoom } from '../world/rooms/index.ts';
import { STEP, WALL } from '../world/rooms/room.ts';
import { describeTower, PLINTH } from '../world/towers/design.ts';
import { lobbyOf, type LobbyKind } from '../world/towers/lobby-list.ts';
import { SPRING } from '../world/towers/lobby-spring.ts';
import { measureHall, sideAt, type Hall } from '../world/towers/lobby.ts';

interface Place {
  x: number;
  y: number;
  z: number;
}

/** The rooms of open houses, and the halls in the feet of skyscrapers. */
export type HouseKind = RoomKind | LobbyKind;

/** The air in a house, in the frame of its lot: x points to the street, and z runs along it. */
export interface Space {
  /** Middle of the lot, at the height of the floor. */
  x: number;
  y: number;
  z: number;
  facing: number;
  /** Back wall and front wall, and how thick the walls are. */
  x0: number;
  x1: number;
  wall: number;
  /** Metres behind the front wall after which somebody is completely inside. */
  entry: number;
  height: number;
  /** Middle of the door. */
  door: number;
  /** Where the room begins and ends beside a place at this depth. */
  sides(x: number): readonly [from: number, to: number];
}

/** An open house, as far as it matters for whoever comes close to it. */
export interface House {
  kind: HouseKind;
  /** It is a high hall of glass and stone with a wide gate, and not a furnished room. */
  hall: boolean;
  space: Space;
  /** Middle of the open door, at the height of a face. */
  doorway: Place;
  /** Where the work of the house is done. */
  heart: Place;
  /** What lies under the feet. */
  floor: 'wood' | 'stone';
  /** Whether something stands in the room, and not on the other side of its walls. */
  contains(place: Place): boolean;
}

/** The open house that somebody is in, or whose door is close. */
export interface Nearby {
  house: House;
  /** 0 on the street and 1 in the room. It changes on the way through the door. */
  inside: number;
  /** Metres to the middle of the door. */
  door: number;
  /** How freely the sound of the room comes out to here: 1 in front of the door, 0 behind the house. */
  open: number;
}

/** Metres from the door at which a house begins to matter. */
export const NEAR = 14;

/** Where the sound of a hall comes from, in its frame. */
const SOURCES: Record<LobbyKind, (hall: Hall) => readonly [x: number, z: number, up: number]> = {
  // Between the cherry tree and the birds of porcelain
  grove: ({ x0 }) => [x0 + 5, 0.8, 3.5],
  spring: ({ x0 }) => [x0 + SPRING.pool.x, SPRING.pool.z, 1.4],
  // The loom in the hall waits for visitors. The one that works stands behind the wall.
  loom: ({ x0 }) => [x0 + 0.1, 8.5, 1.2],
};

export function openHousesOf(lots: readonly Lot[]): House[] {
  return lots.flatMap((lot) => {
    if (lot.room) return [roomOf(lot)];
    return lobbyOf(lot) ? [hallOf(lot)] : [];
  });
}

function roomOf(lot: Lot): House {
  const { room, plan } = planRoom(lot);
  const { kind, x0, x1, z0, z1, height, door } = room;
  const space: Space = {
    ...frameOf(lot, STEP),
    x0,
    x1,
    wall: WALL,
    entry: 1,
    height,
    door: door.z,
    sides: () => [z0, z1],
  };
  const host = plan.people?.find((person) => person.host);
  const heart = host
    ? placeIn(space, host.x, host.z, 1.2)
    : placeIn(space, lerp(x0, x1, 0.25), (z0 + z1) / 2, 1.2);
  const wood = ['timber', 'beam'].includes(plan.finish.floor.name);
  return { kind, hall: false, heart, floor: wood ? 'wood' : 'stone', ...partsOf(space) };
}

function hallOf(lot: Lot): House {
  const hall = measureHall(describeTower(lot));
  const { kind, x0, x1, height } = hall;
  const space: Space = {
    ...frameOf(lot, PLINTH),
    x0,
    x1,
    wall: 0.15,
    entry: 2,
    height,
    door: 0,
    // The glass turns around the corners, and there is street behind it.
    sides(x) {
      const reach = sideAt(hall, x);
      return [-reach, reach];
    },
  };
  const heart = placeIn(space, ...SOURCES[kind](hall));
  // Tiles, slabs and mosaic: all of them sound like stone.
  return { kind, hall: true, heart, floor: 'stone', ...partsOf(space) };
}

const frameOf = (
  { x, y, z, facing }: Lot,
  step: number,
): Pick<Space, 'x' | 'y' | 'z' | 'facing'> => ({
  x,
  y: y + step,
  z,
  facing,
});

const partsOf = (space: Space): Pick<House, 'space' | 'doorway' | 'contains'> => ({
  space,
  doorway: placeIn(space, space.x1 + space.wall / 2, space.door, 1.5),
  contains: (place) => insideOf(space, place) > 0.5,
});

/** Turns a place in the frame of a house into one in the city. */
export function placeIn(space: Space, x: number, z: number, up: number): Place {
  const [c, s] = [Math.cos(space.facing), Math.sin(space.facing)];
  return { x: space.x + x * c - z * s, y: space.y + up, z: space.z + x * s + z * c };
}

/** How far a place is inside a house, from 0 on the street to 1 behind the door. */
export function insideOf(space: Space, { x, y, z }: Place): number {
  const { x0, x1, wall, entry, height, facing } = space;
  const up = y - space.y;
  if (up < -0.6 || up > height) return 0;
  const [dx, dz] = [x - space.x, z - space.z];
  const [c, s] = [Math.cos(facing), Math.sin(facing)];
  const depth = dx * c + dz * s;
  const across = dz * c - dx * s;
  if (depth < x0 - wall || depth > x1 + wall) return 0;
  const [from, to] = space.sides(depth);
  if (across < from - wall || across > to + wall) return 0;
  return 1 - smoothstep(x1 - entry, x1 + wall, depth);
}

/** The room that somebody is in, or the open door close by. Most of the time there is none. */
export function indoors(houses: readonly House[], feet: Place): Nearby | undefined {
  let best: Nearby | undefined;
  for (const house of houses) {
    const { space, doorway } = house;
    // Rooms are at most this much deeper than the reach of their door.
    if (Math.abs(feet.x - doorway.x) > NEAR + 6 || Math.abs(feet.z - doorway.z) > NEAR + 6)
      continue;
    const [dx, dz] = [feet.x - doorway.x, feet.z - doorway.z];
    const door = Math.hypot(dx, feet.y + 1.5 - doorway.y, dz);
    const inside = insideOf(space, feet);
    if (inside === 0 && door > NEAR) continue;
    if (best && (best.inside > inside || (best.inside === inside && best.door < door))) continue;
    const { facing } = space;
    const ahead = dx * Math.cos(facing) + dz * Math.sin(facing);
    // The door is wide, so its direction hardly matters for whoever stands right beside it.
    const open = inside > 0 ? 1 : smoothstep(-0.15, 0.6, (ahead + 1) / (door + 1));
    best = { house, inside, door, open };
  }
  return best;
}
