import { describe, expect, it } from 'vitest';
import { createTowerLifts } from '../src/gameplay/towers.ts';
import { Physics } from '../src/player/physics.ts';
import type { Intent } from '../src/player/input.ts';
import { Player } from '../src/player/player.ts';
import type { Lot } from '../src/world/plan/buildings.ts';
import { createPlan } from '../src/world/plan/plan.ts';
import { SurfaceBuilder } from '../src/world/surface.ts';
import { BASE, describeTower, PLINTH } from '../src/world/towers/design.ts';
import { buildLobby, lobbyPeople, planLobby } from '../src/world/towers/lobby-build.ts';
import { lobbyOf, OPEN_LOBBIES } from '../src/world/towers/lobby-list.ts';
import { NICHE } from '../src/world/towers/lobby-shell.ts';
import { GATE, LANE, sideAt, type Hall } from '../src/world/towers/lobby.ts';
import { towerVolumes, type Volume } from '../src/world/towers/volumes.ts';

const plan = createPlan();
const open = plan.lots.filter((lot) => lobbyOf(lot));
const each = open.map((lot) => [lobbyOf(lot)!, Math.round(lot.x), Math.round(lot.z), lot] as const);

const toCity = (lot: Lot, x: number, z: number): readonly [number, number] => {
  const [c, s] = [Math.cos(lot.facing), Math.sin(lot.facing)];
  return [lot.x + x * c - z * s, lot.z + x * s + z * c];
};

const away = (box: Volume, x: number, z: number): number => {
  const [dx, dz] = [x - box.x, z - box.z];
  const [c, s] = [Math.cos(box.angle), Math.sin(box.angle)];
  const a = Math.max(0, Math.abs(dx * c + dz * s) - box.depth / 2);
  const b = Math.max(0, Math.abs(dz * c - dx * s) - box.width / 2);
  return Math.hypot(a, b);
};

/** What somebody bumps into who doesn't climb. */
const walls = (lot: Lot): Volume[] =>
  towerVolumes(lot).filter(
    ({ bottom, top }) => bottom < lot.y + PLINTH + 1.7 && top > lot.y + PLINTH + 0.36,
  );

const BODY = 0.33;

/** Share of the free floor that can be reached from the gate. */
function reach(lot: Lot, hall: Hall): number {
  const boxes = walls(lot);
  const step = 0.15;
  const [nx, nz] = [Math.floor((hall.x1 - hall.x0) / step), Math.floor((hall.half * 2) / step)];
  const free = Array.from({ length: nx * nz }, (_, n) => {
    const x = hall.x0 + ((n % nx) + 0.5) * step;
    const z = -hall.half + (Math.floor(n / nx) + 0.5) * step;
    if (Math.abs(z) > sideAt(hall, x) - BODY) return false;
    const [px, pz] = toCity(lot, x, z);
    return boxes.every((box) => away(box, px, pz) > BODY);
  });
  const seen = new Set<number>();
  const queue = [Math.floor(nz / 2) * nx + nx - 8];
  while (queue.length > 0) {
    const n = queue.pop()!;
    if (seen.has(n) || !free[n]) continue;
    seen.add(n);
    const i = n % nx;
    if (i > 0) queue.push(n - 1);
    if (i < nx - 1) queue.push(n + 1);
    queue.push(n - nx, n + nx);
  }
  return seen.size / free.filter(Boolean).length;
}

describe('open halls of skyscrapers', () => {
  it('stand in one tower for every entry of the list', () => {
    expect(open.map(lobbyOf).toSorted()).toEqual(OPEN_LOBBIES.map(({ kind }) => kind).toSorted());
  });

  it.each(each)('%s at %d, %d has its floor above the ground', (_kind, _x, _z, lot) => {
    const { hall } = planLobby(describeTower(lot));
    for (let x = hall.x0 - 0.5; x < hall.x1; x += 0.5)
      for (let z = -hall.half; z <= hall.half; z += 0.5)
        expect(plan.height.sample(...toCity(lot, x, z))).toBeLessThan(lot.y + PLINTH);
  });

  it.each(each)('%s at %d, %d leaves room for everybody', (_kind, _x, _z, lot) => {
    const { hall } = planLobby(describeTower(lot));
    const boxes = walls(lot);
    expect(reach(lot, hall)).toBeGreaterThan(0.93);
    // The lift glides through the hall and the gate without touching anything.
    const tall = towerVolumes(lot).filter(
      ({ bottom, top }) => bottom < lot.y + 2.9 && top > lot.y + PLINTH + 0.1,
    );
    for (let x = hall.lift; x < lot.depth / 2 + 1; x += 0.2)
      expect(tall.filter((box) => away(box, ...toCity(lot, x, 0)) < 1.2)).toEqual([]);
    for (let x = hall.lift; x < hall.x1; x += 0.2)
      expect(boxes.filter((box) => away(box, ...toCity(lot, x, 0)) < LANE - 0.05)).toEqual([]);
    // The same tower looks the same everywhere, and what is above the hall stays closed.
    expect(towerVolumes(lot)).toEqual(towerVolumes(lot));
    const above = towerVolumes(lot).filter(
      (box) => box.bottom < lot.y + 8 && box.top >= lot.y + BASE - 0.01,
    );
    expect(above.some((box) => away(box, ...toCity(lot, 0, 0)) === 0)).toBe(true);
  });

  it.each(each)('%s at %d, %d has room for its people', (_kind, _x, _z, lot) => {
    const { hall } = planLobby(describeTower(lot));
    const people = lobbyPeople(lot);
    expect(people.filter(({ host }) => host)).toHaveLength(1);
    for (const { x, y, z, does } of people) {
      expect(y).toBeCloseTo(lot.y + PLINTH, 5);
      const [c, s] = [Math.cos(lot.facing), Math.sin(lot.facing)];
      const across = (z - lot.z) * c - (x - lot.x) * s;
      // Nobody stands in the way of the lift.
      expect(Math.abs(across)).toBeGreaterThan(LANE + 0.3);
      expect(Math.abs(across)).toBeLessThan(hall.half);
      const close = walls(lot).filter((box) => away(box, x, z) < 0.2);
      expect(does === 'sit' ? [] : close).toEqual([]);
    }
  });

  it.each(each)('%s at %d, %d is drawn without holes in its numbers', (_kind, _x, _z, lot) => {
    const out = new SurfaceBuilder();
    out.plants = [];
    buildLobby(out, describeTower(lot), lot);
    const { position, index } = out.build();
    expect(position.every(Number.isFinite)).toBe(true);
    expect(index.length / 3).toBeLessThan(85_000);
  });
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

describe('walking into the hall of a skyscraper', () => {
  it.each(each)('%s at %d, %d leads to the lift and out again', async (_kind, _x, _z, lot) => {
    const physics = await Physics.create(plan);
    const { hall } = planLobby(describeTower(lot));
    const lift = createTowerLifts(plan).find(
      ({ foot }) => Math.hypot(foot.x - lot.x, foot.z - lot.z) < 20,
    )!;
    const player = new Player(physics);
    const outside = toCity(lot, lot.depth / 2 + 2.2, 0.4);
    physics.surround(...outside);
    player.teleport(outside[0], plan.height.sample(...outside) + 0.1, outside[1]);
    /** Walks straight on, and gives the distance that is left when nothing moves any more. */
    const go = (to: readonly [number, number], seconds = 9): number => {
      for (let i = 0; i < 60 * seconds; i++) {
        const [dx, dz] = [to[0] - player.position.x, to[1] - player.position.z];
        if (Math.hypot(dx, dz) < 0.25) return 0;
        player.step(STEP, { ...still, moveZ: 1 }, Math.atan2(-dx, -dz), 0);
      }
      return Math.hypot(to[0] - player.position.x, to[1] - player.position.z);
    };
    for (let i = 0; i < 20; i++) player.step(STEP, still, 0, 0);
    expect(go([lift.foot.x, lift.foot.z])).toBe(0);
    expect(player.position.y).toBeCloseTo(lot.y + PLINTH, 1);
    expect(lift.foot.y).toBeCloseTo(lot.y + PLINTH, 5);
    // The core, the glass and the doors beside the gate are solid.
    // Straight on is the niche of the lifts, where the back wall stops the player.
    expect(go(toCity(lot, hall.x0 - 2, 0), 4)).toBeGreaterThan(2 - NICHE.deep + 0.3);
    expect(go(toCity(lot, hall.x1 - 1.4, 0))).toBe(0);
    expect(go(toCity(lot, hall.x1 - 1.4, GATE.half + 1))).toBe(0);
    expect(go(toCity(lot, hall.x1 + 1.5, GATE.half + 1), 4)).toBeGreaterThan(1.2);
    expect(go(toCity(lot, hall.x1 - 1.2, 0))).toBe(0);
    expect(go(outside)).toBe(0);
    // From the street, nobody gets through the glass either.
    const pane = toCity(lot, hall.x1 + 1.1, GATE.half + 1.6);
    player.teleport(pane[0], lot.y + PLINTH + 0.1, pane[1]);
    expect(go(toCity(lot, hall.x1 - 1.2, GATE.half + 1.6), 4)).toBeGreaterThan(1.2);
  });

  it.each(each)('%s at %d, %d lets the lift out to the roof', async (_kind, _x, _z, lot) => {
    const physics = await Physics.create(plan);
    const { foot, path, roof } = createTowerLifts(plan).find(
      (lift) => Math.hypot(lift.foot.x - lot.x, lift.foot.z - lot.z) < 20,
    )!;
    const player = new Player(physics);
    player.teleport(foot.x, foot.y + 0.1, foot.z);
    player.carry(path, 5);
    const canopy = lot.depth / 2 - 0.35;
    let highest = 0;
    const [c, s] = [Math.cos(lot.facing), Math.sin(lot.facing)];
    for (let t = 0; t < 7; t += STEP) {
      player.step(STEP, still, 0, 0);
      const { x, y, z } = player.position;
      const ahead = (x - lot.x) * c + (z - lot.z) * s;
      // Below the canopy it stays on the ground.
      if (ahead < canopy + 1.2) highest = Math.max(highest, y - lot.y);
      if (y > lot.y + 20) break;
    }
    expect(highest).toBeLessThan(0.6);
    for (let t = 0; t < 7; t += STEP) player.step(STEP, still, 0, 0);
    expect(Math.hypot(player.position.x - roof.x, player.position.z - roof.z)).toBeLessThan(0.6);
  });
});
