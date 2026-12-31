import type { Glow } from '../rooms/bake.ts';
import { relight, type Shine } from '../rooms/bake.ts';
import type { Person } from '../rooms/room.ts';
import type { Lot } from '../plan/buildings.ts';
import { Random } from '../random.ts';
import { SurfaceBuilder, type SurfaceMesh } from '../surface.ts';
import { BASE, describeTower, PLINTH, type Design } from './design.ts';
import { Draft } from './draft.ts';
import {
  FLOOR_LEVEL,
  GATE,
  measureHall,
  panesOf,
  SILL,
  TRANSOM,
  type FurnishLobby,
  type Hall,
  type LobbyPlan,
} from './lobby.ts';
import { grove } from './lobby-grove.ts';
import { spring } from './lobby-spring.ts';
import { loom } from './lobby-loom.ts';
import type { LobbyKind } from './lobby-list.ts';
import { drawGlazing, drawSkin } from './lobby-shell.ts';
import type { Box } from './shape.ts';

const FURNISH: Record<LobbyKind, FurnishLobby> = { grove, spring, loom };

/** The same tower always gets the same hall, on the screen and for the collision. */
export function planLobby(design: Design): { hall: Hall; plan: LobbyPlan } {
  const hall = measureHall(design);
  return { hall, plan: FURNISH[hall.kind](hall, new Random(design.seed ^ 0x10bb)) };
}

/** Draws the hall in the foot of a skyscraper at the highest level of detail. */
export function buildLobby(out: SurfaceBuilder, design: Design, lot: Lot): void {
  const { hall, plan } = planLobby(design);
  const own = new SurfaceBuilder();
  own.plants = out.plants;
  const d = new Draft(own, 0, lot.x, lot.y + FLOOR_LEVEL, lot.z, lot.facing);
  plan.floor(d);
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
  own.fine = false;
  const place = { x: lot.x, y: lot.y + FLOOR_LEVEL, z: lot.z, facing: lot.facing };
  const shine = lightOf(hall, glows);
  // The halls are high, so their light changes slowly and needs fewer vertices than a small room.
  relight(own.build(), place, shine, out, 1.1);
  const above = new SurfaceBuilder();
  above.plants = out.plants;
  plan.ceiling(new Draft(above, 0, lot.x, place.y, lot.z, lot.facing));
  relight(turnedToStreet(above.build(), lot.facing), place, shine, out, 2);
  // Bars and frames are narrow, so their light may change in longer steps.
  const frames = new SurfaceBuilder();
  frames.plants = out.plants;
  const f = new Draft(frames, 0, lot.x, place.y, lot.z, lot.facing);
  drawGlazing(f, hall, plan.bars, plan.stone);
  plan.core(f);
  relight(frames.build(), place, shine, out, 2);
  drawSkin(new Draft(out, 0, lot.x, place.y, lot.z, lot.facing), hall);
}

/**
 * What looks straight down would only see the brown ground below the city. The bright floor of the
 * hall and the street light a ceiling from the front, so its faces turn that way a little. More of
 * it would turn them away from somebody at the lift, and the ceiling would get dark at a distance.
 */
const TILT = 0.6;

function turnedToStreet(mesh: SurfaceMesh, facing: number): SurfaceMesh {
  const { normal } = mesh;
  for (let i = 0; i < normal.length; i += 3) {
    const down = Math.max(0, -normal[i + 1]! - 0.3);
    const [x, y, z] = [
      normal[i]! + Math.cos(facing) * down * TILT,
      normal[i + 1]!,
      normal[i + 2]! + Math.sin(facing) * down * TILT,
    ];
    normal.set(
      [x, y, z].map((v) => v / Math.hypot(x, y, z)),
      i,
    );
  }
  return mesh;
}

/** Daylight comes through the glass on three sides, and gets weaker below the wide gallery. */
function lightOf(hall: Hall, glows: readonly Glow[]): Shine {
  const { x0, x1, height } = hall;
  const spots = panesOf(hall).flatMap(({ a, b, nx, nz, width }) =>
    (
      [
        [SILL, TRANSOM, 1],
        [TRANSOM, height - 0.2, 0.55],
      ] as const
    ).map(([low, high, clear]) => ({
      x: (a[0] + b[0]) / 2,
      y: (low + high) / 2,
      z: (a[1] + b[1]) / 2,
      nx,
      nz,
      area: width * (high - low) * clear,
    })),
  );
  for (const side of [-0.5, 0.5]) {
    spots.push({
      x: x1,
      y: GATE.door / 2,
      z: side * GATE.half,
      nx: -1,
      nz: 0,
      area: GATE.half * GATE.door,
    });
    spots.push({
      x: x1,
      y: (GATE.door + height) / 2,
      z: side * GATE.half,
      nx: -1,
      nz: 0,
      area: GATE.half * (height - GATE.door) * 0.5,
    });
  }
  return (x, y, z, nx, ny, nz) => {
    let day = 0;
    for (const pane of spots) {
      const [dx, dy, dz] = [pane.x - x, pane.y - y, pane.z - z];
      const r2 = dx * dx + dy * dy + dz * dz;
      const r = Math.sqrt(r2) || 1;
      const from = Math.max(0, -(dx * pane.nx + dz * pane.nz) / r);
      const to = Math.max(0, (dx * nx + dy * ny + dz * nz) / r + 0.12) / 1.12;
      day += (pane.area * from * to) / (Math.PI * r2 + pane.area);
    }
    const deep = (x1 - x) / (x1 - x0);
    let lamp = 0;
    for (const glow of glows) {
      const [dx, dy, dz] = [glow.x - x, glow.y - y, glow.z - z];
      const r2 = dx * dx + dy * dy + dz * dz;
      const r = Math.sqrt(r2) || 1;
      const to = Math.max(0, (dx * nx + dy * ny + dz * nz) / r + 0.3) / 1.3;
      lamp += (glow.power * to) / (0.5 + r2);
    }
    const edge = (away: number): number => 1 - 0.32 * Math.exp(-Math.max(0, away) / 0.45);
    const wall = Math.abs(x - x0);
    const level = Math.min(Math.abs(y), Math.abs(height - y));
    const corner = level < 0.03 ? edge(wall) : wall < 0.03 ? edge(level) : 1;
    // Bright floors and walls throw light back, most of it at the ceiling.
    const bounce = 0.2 + 0.7 * Math.max(0, -ny);
    return {
      day: Math.min(1, (0.52 - 0.14 * deep + day * 1.5) * corner),
      lamp: Math.min(4, (lamp + bounce) * corner),
    };
  };
}

type Add = (box: Box, bottom: number, top: number, walkable: boolean) => void;

/** Everything solid in and around the hall, measured from the ground of the tower. */
export function addLobbyVolumes(design: Design, add: Add): void {
  const { hall, plan } = planLobby(design);
  const { glass, x0, height } = hall;
  const ceiling = PLINTH + height;
  // The tower above, as wide as it was, and the core
  add(
    { x: glass.x, z: 0, hx: glass.hx - 0.35, hz: glass.hz - 0.35, turn: 0 },
    ceiling,
    BASE,
    false,
  );
  const back = glass.x - glass.hx + 0.35;
  add(
    { x: (back + x0) / 2, z: 0, hx: (x0 - back) / 2, hz: glass.hz - 0.35, turn: 0 },
    0,
    ceiling,
    false,
  );
  for (const { a, b, nx, nz, width } of panesOf(hall))
    add(
      {
        x: (a[0] + b[0]) / 2,
        z: (a[1] + b[1]) / 2,
        hx: 0.13,
        hz: width / 2 + 0.03,
        turn: Math.atan2(nz, nx),
      },
      0,
      ceiling,
      false,
    );
  const gate = { x: hall.x1, z: 0, hx: 0.13, hz: GATE.half, turn: 0 };
  add(gate, PLINTH + GATE.door, ceiling, false);
  // The doors stand open behind the glass beside them.
  for (const side of [-1, 1])
    add(
      { x: hall.x1 - 0.17, z: side * (GATE.half + 0.96), hx: 0.05, hz: 0.98, turn: 0 },
      0,
      PLINTH + GATE.door,
      false,
    );
  for (const { x, z, y = 0, turn = 0, solid, more = [] } of plan.pieces) {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (const part of [...(solid ? [{ x: 0, z: 0, turn: 0, ...solid }] : []), ...more]) {
      add(
        {
          x: x + part.x * c - part.z * s,
          z: z + part.x * s + part.z * c,
          hx: part.hx,
          hz: part.hz,
          turn: turn + (part.turn ?? 0),
        },
        PLINTH + y + (part.bottom ?? 0),
        PLINTH + y + part.top,
        part.walkable ?? false,
      );
    }
  }
}

/** The people in the hall, at their places in the city. */
export function lobbyPeople(
  lot: Lot,
): (Pick<Person, 'does' | 'host'> & Record<'x' | 'y' | 'z' | 'yaw', number>)[] {
  const design = describeTower(lot);
  if (!design.open) return [];
  const [c, s] = [Math.cos(lot.facing), Math.sin(lot.facing)];
  return planLobby(design).plan.people.map(({ x, y = 0, z, turn, does, host }) => {
    const angle = lot.facing + turn;
    const person = {
      x: lot.x + x * c - z * s,
      y: lot.y + PLINTH + y,
      z: lot.z + x * s + z * c,
      yaw: Math.atan2(Math.cos(angle), Math.sin(angle)),
      does,
    };
    return host === undefined ? person : Object.assign(person, { host });
  });
}
