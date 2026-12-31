import { designBuilding, type Design } from '../architecture/styles.ts';
import { lotHeight } from '../greybox.ts';
import type { Lot } from '../plan/buildings.ts';
import { Random } from '../random.ts';
import { SurfaceBuilder, type SurfaceMesh } from '../surface.ts';
import { Draft } from '../towers/draft.ts';
import type { Volume } from '../towers/volumes.ts';
import { bakeRoom, COARSE, type Glow } from './bake.ts';
import type { RoomKind } from './houses.ts';
import { bakery } from './kinds/bakery.ts';
import { cafe } from './kinds/cafe.ts';
import { library } from './kinds/library.ts';
import { music } from './kinds/music.ts';
import { pottery } from './kinds/pottery.ts';
import { seeds } from './kinds/seeds.ts';
import { study } from './kinds/study.ts';
import { bath } from './kinds/bath.ts';
import { herbs } from './kinds/herbs.ts';
import { home } from './kinds/home.ts';
import { kitchen } from './kinds/kitchen.ts';
import { school } from './kinds/school.ts';
import { theatre } from './kinds/theatre.ts';
import { workshop } from './kinds/workshop.ts';
import { sails } from './kinds/sails.ts';
import { farm } from './kinds/farm.ts';
import { stars } from './kinds/stars.ts';
import { glass } from './kinds/glass.ts';
import { swap } from './kinds/swap.ts';
import { print } from './kinds/print.ts';
import { radio } from './kinds/radio.ts';
import { toys } from './kinds/toys.ts';
import {
  DOOR,
  measureRoom,
  type Person,
  STEP,
  toWorld,
  WALL,
  type Furnish,
  type Room,
  type RoomPlan,
  type Steam,
} from './room.ts';
import { drawBlinds, drawShell, leafBox, type Opening } from './shell.ts';

const FURNISH: Record<RoomKind, Furnish> = {
  bakery,
  cafe,
  library,
  music,
  pottery,
  seeds,
  study,
  workshop,
  bath,
  herbs,
  home,
  kitchen,
  school,
  theatre,
  sails,
  farm,
  stars,
  glass,
  swap,
  print,
  radio,
  toys,
};

/** The same house always gets the same furniture, on the screen and for the collision. */
export function planRoom(lot: Lot, design = designBuilding(lot)): { room: Room; plan: RoomPlan } {
  const room = measureRoom(design);
  return { room, plan: FURNISH[room.kind](room, new Random(lot.seed ^ 0x5eed)) };
}

/** Leaves away what is too small to be seen through a window from the other end of the street. */
function onlyLargeFar(mesh: SurfaceMesh): SurfaceMesh {
  const { position, index } = mesh;
  const count = index.length / 3;
  const fine = mesh.fine?.slice() ?? new Uint8Array(count);
  const away = (a: number, b: number): number =>
    Math.hypot(...[0, 1, 2].map((k) => position[a * 3 + k]! - position[b * 3 + k]!));
  for (let t = 0; t < count; t++) {
    if (fine[t]) continue;
    const [a, b, c] = [index[t * 3]!, index[t * 3 + 1]!, index[t * 3 + 2]!];
    if (Math.max(away(a, b), away(b, c), away(c, a)) < 0.16) fine[t] = 1;
  }
  return { ...mesh, fine };
}

/** Draws the inside of an open house at the highest level of detail. */
export function buildRoom(
  out: SurfaceBuilder,
  design: Design,
  openings: readonly Opening[],
  /** Distance along the outer wall at which the front begins. */
  front0: number,
): void {
  const { lot } = design;
  const { room, plan } = planRoom(lot, design);
  const draft = (to: SurfaceBuilder): Draft =>
    new Draft(to, 0, lot.x, lot.y + STEP, lot.z, lot.facing);
  const shell = new SurfaceBuilder();
  drawShell(shell, draft(shell), room, design, plan.finish, openings, front0);
  drawBlinds(draft(out), room, design);
  const own = new SurfaceBuilder();
  const d = draft(own);
  const glows: Glow[] = [];
  plan.pieces.forEach((piece, i) => {
    const { x, z, y = 0, turn = 0, glow } = piece;
    own.fine = !piece.large;
    piece.draw(d.at(x, y, z, turn), new Random(lot.seed + i * 7919));
    if (!glow) return;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const { x: gx = 0, z: gz = 0 } = glow;
    glows.push({
      x: x + gx * c - gz * s,
      y: y + glow.y,
      z: z + gx * s + gz * c,
      power: glow.power,
    });
  });
  bakeRoom(room, shell.build(), glows, out);
  bakeRoom(room, onlyLargeFar(own.build()), glows, out, COARSE);
}

/** Everything that steams in an open house, at its place in the city. */
export function roomSteam(lot: Lot): Required<Steam>[] {
  const { room, plan } = planRoom(lot);
  return plan.pieces.flatMap(({ x, y = 0, z, turn = 0, steam }) => {
    if (!steam) return [];
    const { x: a = 0, z: b = 0 } = steam;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const [wx, , wz] = toWorld(room, [x + a * c - b * s, 0, z + a * s + b * c]);
    return [{ ...steam, x: wx, y: lot.y + STEP + y + steam.y, z: wz }];
  });
}

/** The people in an open house, at their places in the city. */
export function roomPeople(
  lot: Lot,
): (Pick<Person, 'does' | 'host'> & Record<'x' | 'y' | 'z' | 'yaw', number>)[] {
  const { room, plan } = planRoom(lot);
  return (plan.people ?? []).map(({ x, y = 0, z, turn, does, host }) => {
    const [wx, , wz] = toWorld(room, [x, 0, z]);
    const angle = lot.facing + turn;
    const yaw = Math.atan2(Math.cos(angle), Math.sin(angle));
    return { x: wx, y: lot.y + STEP + y, z: wz, yaw, does, host };
  });
}

/** Boxes of a room in its own frame, as [x, z, turn, hx, hz, bottom, top, walkable]. */
type Box = readonly [number, number, number, number, number, number, number, boolean];

/** Half the width of the one who lives here, for those who bump into them. */
export const HOST = 0.2;

/** Everything solid in and around an open house: its walls, the floors above it and the furniture. */
export function roomVolumes(lot: Lot): Volume[] {
  const { room, plan } = planRoom(lot);
  const { x0, z0, z1, height, door } = room;
  const [hd, hw] = [lot.depth / 2, lot.width / 2];
  const roof = lotHeight(lot.floors) - STEP;
  const [left, right] = [door.z - door.half + 0.12, door.z + door.half - 0.12];
  const front = (from: number, to: number, bottom: number, top: number): Box => [
    hd - WALL / 2,
    (from + to) / 2,
    0,
    WALL / 2,
    (to - from) / 2,
    bottom,
    top,
    false,
  ];
  const back = (x0 + -hd) / 2;
  const leaf = leafBox(room);
  const boxes: Box[] = [
    // Ground and floor, down into the earth
    [0, 0, 0, hd, hw, -6, 0, true],
    // Everything above the ceiling
    [0, 0, 0, hd, hw, height, roof, true],
    front(-hw, left, 0, height),
    front(right, hw, 0, height),
    front(left, right, DOOR.height + 0.14, height),
    [back, 0, 0, x0 - back, hw, 0, height, false],
    [0, (z0 - hw) / 2, 0, hd, (z0 + hw) / 2, 0, height, false],
    [0, (z1 + hw) / 2, 0, hd, (hw - z1) / 2, 0, height, false],
    [leaf.x, leaf.z, leaf.turn, leaf.hx, 0.03, 0, DOOR.height, false],
  ];
  for (const { x, z, y = 0, turn = 0, solid, more = [] } of plan.pieces) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (const part of [...(solid ? [{ x: 0, z: 0, turn: 0, ...solid }] : []), ...more]) {
      boxes.push([
        x + part.x * c - part.z * s,
        z + part.x * s + part.z * c,
        turn + (part.turn ?? 0),
        part.hx,
        part.hz,
        y + (part.bottom ?? 0),
        y + part.top,
        part.walkable ?? false,
      ]);
    }
  }
  // Whoever is at home here is always there. The others come and go.
  for (const { x, z, y = 0, turn, host, soft } of plan.people ?? [])
    if (host && !soft) boxes.push([x, z, turn, HOST, HOST, y, y + 1.7, false]);
  return boxes.map(([x, z, turn, hx, hz, bottom, top, walkable]) => {
    const [wx, , wz] = toWorld(room, [x, 0, z]);
    return {
      x: wx,
      z: wz,
      angle: lot.facing + turn,
      depth: hx * 2,
      width: hz * 2,
      bottom: lot.y + STEP + bottom,
      top: lot.y + STEP + top,
      walkable,
    };
  });
}
