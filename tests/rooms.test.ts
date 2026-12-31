import { describe, expect, it } from 'vitest';
import { Physics } from '../src/player/physics.ts';
import type { Intent } from '../src/player/input.ts';
import { Player } from '../src/player/player.ts';
import { wallTest } from '../src/gameplay/goals.ts';
import { buildBuilding } from '../src/world/architecture/building.ts';
import { createPlan } from '../src/world/plan/plan.ts';
import { INDOORS } from '../src/world/rooms/bake.ts';
import { houseNumber, OPEN_HOUSES } from '../src/world/rooms/houses.ts';
import { HOST, planRoom } from '../src/world/rooms/index.ts';
import { toWorld, type Room } from '../src/world/rooms/room.ts';
import { SurfaceBuilder } from '../src/world/surface.ts';

const plan = createPlan();
const open = plan.lots.filter((lot) => lot.room);
const names = open.map((lot) => [lot.room!, Math.round(lot.x), Math.round(lot.z), lot] as const);

interface Box {
  x: number;
  z: number;
  turn: number;
  hx: number;
  hz: number;
  bottom: number;
  top: number;
}

/** Everything in a room that a body can bump into. */
function solids({ pieces }: ReturnType<typeof planRoom>['plan']): Box[] {
  return pieces.flatMap(({ x, z, y = 0, turn = 0, solid, more = [] }) =>
    [...(solid ? [{ x: 0, z: 0, ...solid }] : []), ...more].map((part) => ({
      x: x + part.x * Math.cos(turn) - part.z * Math.sin(turn),
      z: z + part.x * Math.sin(turn) + part.z * Math.cos(turn),
      turn: turn + ('turn' in part ? (part.turn ?? 0) : 0),
      hx: part.hx,
      hz: part.hz,
      bottom: y + (part.bottom ?? 0),
      top: y + part.top,
    })),
  );
}

const cornersOf = ({ x, z, turn, hx, hz }: Box): [number, number][] =>
  [
    [1, 1],
    [1, -1],
    [-1, -1],
    [-1, 1],
  ].map(([a, b]) => [
    x + a! * hx * Math.cos(turn) - b! * hz * Math.sin(turn),
    z + a! * hx * Math.sin(turn) + b! * hz * Math.cos(turn),
  ]);

const distance = (box: Box, x: number, z: number): number => {
  const [dx, dz] = [x - box.x, z - box.z];
  const [c, s] = [Math.cos(box.turn), Math.sin(box.turn)];
  const a = Math.max(0, Math.abs(dx * c + dz * s) - box.hx);
  const b = Math.max(0, Math.abs(dz * c - dx * s) - box.hz);
  return Math.hypot(a, b);
};

/** Share of the free floor that a body can walk to from the door. */
function reach({ x0, x1, z0, z1, door }: Room, boxes: readonly Box[]): number {
  const step = 0.1;
  const body = 0.33;
  const [nx, nz] = [Math.floor((x1 - x0) / step), Math.floor((z1 - z0) / step)];
  const low = boxes.filter(({ bottom, top }) => bottom < 1.7 && top > 0.46);
  const free = (i: number, k: number): boolean => {
    const [x, z] = [x0 + (i + 0.5) * step, z0 + (k + 0.5) * step];
    if (x < x0 + body || x > x1 - body || z < z0 + body || z > z1 - body) return false;
    return low.every((box) => distance(box, x, z) > body);
  };
  const isOpen = Array.from({ length: nx * nz }, (_, n) => free(n % nx, Math.floor(n / nx)));
  const seen = new Set<number>();
  const start = Math.floor((door.z - z0) / step) * nx + Math.floor((x1 - 0.5 - x0) / step);
  const queue = [start];
  while (queue.length > 0) {
    const n = queue.pop()!;
    if (seen.has(n) || !isOpen[n]) continue;
    seen.add(n);
    const i = n % nx;
    if (i > 0) queue.push(n - 1);
    if (i < nx - 1) queue.push(n + 1);
    queue.push(n - nx, n + nx);
  }
  return seen.size / isOpen.filter(Boolean).length;
}

describe('open houses', () => {
  it('knows every house by its number', () => {
    const numbers = open.map((lot) => `${lot.room} ${houseNumber(lot)}`);
    expect(new Set(numbers).size).toBe(OPEN_HOUSES.length);
    expect(open.every((lot) => houseNumber(lot) >= 0)).toBe(true);
  });

  it('finds one house for every entry of the list', () => {
    expect(open.map(({ room }) => room).toSorted()).toEqual(
      OPEN_HOUSES.map(({ kind }) => kind).toSorted(),
    );
  });

  it.each(names)(
    '%s at %d, %d is furnished so that everybody gets around',
    (_kind, _x, _z, lot) => {
      const { room, plan: made } = planRoom(lot);
      const boxes = solids(made);
      const slack = 0.04;
      for (const box of boxes)
        for (const [x, z] of cornersOf(box)) {
          expect(x).toBeGreaterThan(room.x0 - slack);
          expect(x).toBeLessThan(room.x1 + slack);
          expect(z).toBeGreaterThan(room.z0 - slack);
          expect(z).toBeLessThan(room.z1 + slack);
        }
      // Two steps into the room are always free.
      for (const box of boxes.filter(({ bottom }) => bottom < 1.9))
        for (let x = room.x1 - 1.8; x < room.x1; x += 0.2)
          expect(distance(box, x, room.door.z)).toBeGreaterThan(0.4);
      const bodies = (made.people ?? [])
        .filter(({ host, soft }) => host && !soft)
        .map(({ x, z, y = 0, turn }) => ({
          x,
          z,
          turn,
          hx: HOST,
          hz: HOST,
          bottom: y,
          top: y + 1.7,
        }));
      expect(reach(room, [...boxes, ...bodies])).toBeGreaterThan(0.93);
      // Nobody stands in the furniture or in the door, and there is always one who talks.
      const people = made.people ?? [];
      expect(people.filter(({ host }) => host)).toHaveLength(1);
      for (const { x, z, y = 0, does } of people) {
        expect(Math.hypot(x - room.x1, z - room.door.z)).toBeGreaterThan(1.8);
        if (does === 'sit') continue;
        const near = boxes.filter(({ bottom, top }) => bottom < y + 1.7 && top > y + 0.1);
        for (const box of near) expect(distance(box, x, z)).toBeGreaterThan(0.18);
      }
      // The same house looks the same everywhere.
      expect(solids(planRoom(lot).plan)).toEqual(boxes);
    },
  );
});

const STEP = 1 / 60;
const still: Intent = {
  moveX: 0,
  moveZ: 0,
  sprint: false,
  jumpHeld: false,
  jump: false,
  interact: false,
  bicycle: false,
  sense: false,
  hint: false,
};

describe('what is drawn of open houses', () => {
  it.each(names)('%s at %d, %d is sound and not too heavy', (_kind, _x, _z, lot) => {
    const out = new SurfaceBuilder();
    buildBuilding(out, lot, 0, (x, z) => plan.height.sample(x, z));
    const { position, normal, uv, color, surface, index, fine } = out.build();
    for (const data of [position, normal, uv, color, surface])
      expect(data.every(Number.isFinite)).toBe(true);
    const count = position.length / 3;
    expect(index.every((i) => i < count)).toBe(true);
    let worst = 0;
    let indoors = 0;
    for (let i = 0; i < count; i++) {
      const long = Math.hypot(normal[i * 3]!, normal[i * 3 + 1]!, normal[i * 3 + 2]!);
      worst = Math.max(worst, Math.abs(long - 1));
      // What is inside of a room carries its daylight on top of a 2.
      const light = surface[i * 4 + 1]!;
      if (light >= INDOORS) indoors++;
      worst = Math.max(worst, light < 0 || light > 3 || (light > 1 && light < 2) ? 1 : 0);
    }
    expect(worst).toBeLessThan(0.02);
    expect(indoors).toBeGreaterThan(10000);
    // Only what is large enough is drawn beyond 45 m.
    const near = fine?.reduce((sum, mark) => sum + mark, 0) ?? 0;
    expect(index.length / 3).toBeLessThan(165000);
    expect(index.length / 3 - near).toBeLessThan(90000);
  });

  it('has a simple picture of the room from far away', () => {
    for (const lot of open) {
      const out = new SurfaceBuilder();
      buildBuilding(out, lot, 1, (x, z) => plan.height.sample(x, z));
      const { surface, index } = out.build();
      expect(index.length / 3).toBeLessThan(2300);
      for (let i = 1; i < surface.length; i += 4) expect(surface[i]).toBeLessThanOrEqual(1);
    }
  });
});

describe('walking into open houses', () => {
  const climbable = wallTest(plan.lots);

  it.each(names)(
    '%s at %d, %d can be entered from the street and left again',
    async (_kind, _x, _z, lot) => {
      const physics = await Physics.create(plan);
      const { room } = planRoom(lot);
      const { x1, door } = room;
      const outside = toWorld(room, [x1 + 3.4, 0, door.z]);
      const inside = toWorld(room, [x1 - 1.4, 0, door.z]);
      physics.surround(outside[0], outside[2]);
      const player = new Player(physics);
      player.teleport(outside[0], plan.height.sample(outside[0], outside[2]) + 0.1, outside[2]);
      const go = (to: readonly [number, number, number]): number => {
        for (let i = 0; i < 60 * 6; i++) {
          const [dx, dz] = [to[0] - player.position.x, to[2] - player.position.z];
          if (Math.hypot(dx, dz) < 0.25) return 0;
          player.step(STEP, { ...still, moveZ: 1 }, Math.atan2(-dx, -dz), 0);
        }
        return Math.hypot(to[0] - player.position.x, to[2] - player.position.z);
      };
      for (let i = 0; i < 20; i++) player.step(STEP, still, 0, 0);
      // Once vines cover the walls, everybody can climb them, but not at the open door.
      const { ladder } = player;
      player.ladder = (x, y, z, yaw) => climbable(x, y, z, yaw) !== undefined;
      expect(go(inside)).toBeLessThan(0.3);
      expect(player.position.y).toBeCloseTo(lot.y + 0.05, 1);
      // The walls are as solid as before.
      const window = room.windows[0]!;
      const pane = toWorld(room, [x1 + 2, 0, window.z]);
      go(toWorld(room, [x1 - 1.1, 0, door.z]));
      expect(go(outside)).toBeLessThan(0.3);
      player.ladder = ladder;
      expect(go(pane)).toBeLessThan(1.2);
      expect(go(toWorld(room, [x1 - 1, 0, window.z]))).toBeGreaterThan(0.6);
    },
  );

  it('has a stair in the library that leads to the gallery', async () => {
    const lot = open.find(({ room }) => room === 'library')!;
    const physics = await Physics.create(plan);
    const { room, plan: made } = planRoom(lot);
    const steps = made.pieces
      .flatMap(({ more = [] }) => more)
      .filter(({ walkable, hx, hz }) => walkable && hx < 0.2 && hz < 0.7)
      .toSorted((a, b) => a.top - b.top);
    expect(steps.length).toBeGreaterThan(10);
    const [low, high] = [steps[0]!, steps.at(-1)!];
    const foot = toWorld(room, [low.x + 0.8, 0, low.z]);
    physics.surround(foot[0], foot[2]);
    const player = new Player(physics);
    player.teleport(foot[0], lot.y + 0.1, foot[2]);
    const end = toWorld(room, [high.x - 0.9, 0, high.z]);
    for (let i = 0; i < 60 * 8; i++) {
      const [dx, dz] = [end[0] - player.position.x, end[2] - player.position.z];
      if (Math.hypot(dx, dz) < 0.2) break;
      player.step(STEP, { ...still, moveZ: 1 }, Math.atan2(-dx, -dz), 0);
    }
    expect(player.position.y - lot.y).toBeGreaterThan(3);
  });
});
