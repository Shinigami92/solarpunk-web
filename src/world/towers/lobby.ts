import type { Paint } from '../architecture/elements.ts';
import type { Person, Piece } from '../rooms/room.ts';
import type { Random } from '../random.ts';
import { PLINTH, type Design } from './design.ts';
import type { Draft } from './draft.ts';
import type { LobbyKind } from './lobby-list.ts';
import { locate, spot, type Plan } from './shape.ts';

/**
 * The frame of an open hall: x points to the street, z runs along it, and y is the height above the
 * floor. Glass closes it to the street and to both sides, and the core of the tower to the back.
 */
export interface Hall {
  kind: LobbyKind;
  design: Design;
  /** Line of the glass. */
  glass: Plan;
  /** Wall of the core, and the glass at the street. */
  x0: number;
  x1: number;
  /** Half the way from one side to the other. */
  half: number;
  height: number;
  /** Where the glass lift waits. It leaves the hall through the gate. */
  lift: number;
}

/** Height of the drawn floor above the ground of the tower. It covers the stone of the plinth. */
export const FLOOR_LEVEL = PLINTH + 0.012;
/** Half the width of the gate, the height of its doors, and how high the glass above them goes. */
export const GATE = { half: 2.1, door: 3.42, high: 5.05 } as const;
/** Half the width of the way from the lift to the gate. Nothing may stand there. */
export const LANE = 1.4;
/** Heights of the sill and of the bar across the glass. */
export const SILL = 0.34;
export const TRANSOM = 2.95;
/** The gallery around the tower hides the end of the glass. */
export const HEAD = 6.3;

const DEPTH: Record<LobbyKind, number> = { grove: 10.6, spring: 11.4, loom: 12.4 };

export function measureHall(design: Design): Hall {
  const { lobby, open } = design;
  if (!open) throw new Error('The foot of this tower is closed.');
  const x1 = lobby.x + lobby.hx;
  const x0 = x1 - DEPTH[open];
  return { kind: open, design, glass: lobby, x0, x1, half: lobby.hz, height: 6.1, lift: x0 + 1.9 };
}

/** One thing, or a group of them, in the frame of the hall. */
export type LobbyPiece = Piece;

export interface LobbyPlan {
  pieces: readonly LobbyPiece[];
  people: readonly Person[];
  /** Floor, ceiling and the wall of the core, which every hall makes from its own materials. */
  floor(d: Draft): void;
  ceiling(d: Draft): void;
  core(d: Draft): void;
  /** Bars of the glass, and the stone of its sill and of the posts beside the core. */
  bars: Paint;
  stone: Paint;
}

export type FurnishLobby = (hall: Hall, rng: Random) => LobbyPlan;

/** Places along the glass from one end of the core to the other, as positions on its plan. */
export interface Glazing {
  /** From the core along the side with positive z to the gate, and from the gate back to the core. */
  runs: readonly [readonly number[], readonly number[]];
  /** Where the hall begins and ends. Between them lies the closed part of the foot. */
  from: number;
  to: number;
}

/** Width of a pane. */
const PANE = 1.42;

export function glazing({ glass, x0 }: Hall): Glazing {
  const { x, hx, hz, corner } = glass;
  const straight = 2 * (hx - corner);
  const share = (x0 - (x - hx + corner)) / straight;
  const [from, to] = [6 + share, 3 - share];
  const gate = (1 - GATE.half / (hz - corner)) / 2;
  const steps = (a: number, b: number, length: number): number[] => {
    const count = Math.max(1, Math.round(length / PANE));
    return Array.from({ length: count }, (_, i) => a + ((b - a) * i) / count);
  };
  const bend = (corner * Math.PI) / 2;
  const front = hz - corner - GATE.half;
  const side = straight * (1 - share);
  return {
    from,
    to,
    runs: [
      [...steps(from, 7, side), ...steps(7, 8, bend), ...steps(8, 8 + gate, front), 8 + gate],
      [...steps(1 - gate, 1, front), ...steps(1, 2, bend), ...steps(2, to, side), to],
    ],
  };
}

/** A pane of glass between two bars, with its direction to the inside. */
export interface Pane {
  a: readonly [x: number, z: number];
  b: readonly [x: number, z: number];
  nx: number;
  nz: number;
  width: number;
}

const s = spot();

export function panesOf(hall: Hall): Pane[] {
  const at = (q: number): readonly [number, number] => {
    const { x, z } = locate(hall.glass, q, 0, s);
    return [x, z];
  };
  return glazing(hall).runs.flatMap((run) =>
    run.slice(1).map((q, i): Pane => {
      const [a, b] = [at(run[i]!), at(q)];
      const width = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return { a, b, width, nx: (b[1] - a[1]) / width, nz: -(b[0] - a[0]) / width };
    }),
  );
}

/** How far the hall reaches to both sides at a distance from the core. */
export function sideAt({ x1, half, glass: { corner } }: Hall, x: number): number {
  const over = x - (x1 - corner);
  return over <= 0 ? half : half - corner + Math.sqrt(Math.max(0, corner * corner - over * over));
}

/** Cells of this size are small enough for the light, see `relight`. */
const CELL = 0.52;

/** Depths at which floor and ceiling are cut, closer together where the glass turns. */
export function cuts({ x0, x1, glass: { corner } }: Hall): number[] {
  const bend = x1 - corner;
  const long = Math.round((bend - x0) / CELL);
  return [
    ...Array.from({ length: long }, (_, i) => x0 + ((bend - x0) * i) / long),
    ...Array.from({ length: 11 }, (_, i) => bend + corner * Math.sin((i / 10) * (Math.PI / 2))),
  ];
}

/** Edge of a zone: a distance to the middle, or a line that bends on the way to the street. */
export type Edge = number | ((x: number) => number);

/**
 * Part of the floor or the ceiling between two edges, which count from the middle of the hall.
 * Zones lie side by side at the same height, so that they never fight for the same place.
 */
export function zone(d: Draft, hall: Hall, y: number, left: Edge, right: Edge, up = true): void {
  const xs = cuts(hall);
  const at = (edge: Edge, x: number): number => {
    const reach = sideAt(hall, x);
    return Math.max(-reach, Math.min(reach, typeof edge === 'number' ? edge : edge(x)));
  };
  const wide = Math.max(...xs.map((x) => at(right, x) - at(left, x)));
  const across = Math.max(1, Math.round(wide / CELL));
  d.grid(across, xs.length - 1, false, (i, j, p) => {
    const x = xs[j]!;
    const [a, b] = [at(left, x), at(right, x)];
    const z = a + ((b - a) * (up ? i : across - i)) / across;
    p[0] = x;
    p[1] = y;
    p[2] = z;
    p[3] = z;
    p[4] = x;
  });
}
