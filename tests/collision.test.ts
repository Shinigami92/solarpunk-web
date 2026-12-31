import { beforeAll, describe, expect, it } from 'vitest';
import { bridgeRails, Physics } from '../src/player/physics.ts';
import { archVolumes } from '../src/world/architecture/bridge.ts';
import { Player } from '../src/player/player.ts';
import type { Lot } from '../src/world/plan/buildings.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { buildFurniture, type Furniture } from '../src/world/street/furniture.ts';
import { buildLamp } from '../src/world/street/lamps.ts';
import { furnitureWalls } from '../src/world/street/walls.ts';
import { SurfaceBuilder } from '../src/world/surface.ts';
import { describeTower } from '../src/world/towers/design.ts';
import {
  bridgeHeight,
  bridgeLength,
  buildSkybridge,
  skybridgeRings,
} from '../src/world/towers/skybridge.ts';
import { buildTower } from '../src/world/towers/tower.ts';
import type { Volume } from '../src/world/towers/volumes.ts';
import { towerProps } from '../src/world/towers/walls.ts';

type Point = readonly [x: number, y: number, z: number];

/** Part of a body that meets things: above the knees and below the head. */
const LOW = 0.55;
const HIGH = 1.6;

let plan: CityPlan;
let physics: Physics;
beforeAll(async () => {
  plan = createPlan();
  physics = await Physics.create(plan);
});

const ground = (x: number, z: number): number => plan.height.sample(x, z);

/** Points on everything that is drawn at body height above `floor`, one for each cell of 12 cm. */
function drawn(draw: (out: SurfaceBuilder) => void, floor: number): Point[] {
  const out = new SurfaceBuilder();
  out.plants = [];
  draw(out);
  const { position, index } = out.build();
  const corner = (i: number): Point => {
    const k = index[i]! * 3;
    return [position[k]!, position[k + 1]!, position[k + 2]!];
  };
  const cells = new Map<string, Point>();
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [corner(i), corner(i + 1), corner(i + 2)];
    const heights = [a[1], b[1], c[1]];
    if (Math.max(...heights) < floor + LOW || Math.min(...heights) > floor + HIGH) continue;
    const long = Math.max(
      Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
      Math.hypot(a[0] - c[0], a[1] - c[1], a[2] - c[2]),
      Math.hypot(b[0] - c[0], b[1] - c[1], b[2] - c[2]),
    );
    const n = Math.ceil(long / 0.25);
    for (let u = 0; u < n; u++)
      for (let v = 0; v < n - u; v++) {
        const s = (u + 1 / 3) / n;
        const t = (v + 1 / 3) / n;
        const mix = (k: 0 | 1 | 2): number => a[k] * (1 - s - t) + b[k] * s + c[k] * t;
        const y = mix(1);
        if (y < floor + LOW || y > floor + HIGH) continue;
        const point = [mix(0), y, mix(2)] as const;
        cells.set(point.map((value) => Math.round(value / 0.12)).join(), point);
      }
  }
  return [...cells.values()];
}

/** Share of the points that are more than 20 cm away from everything solid. */
function open(points: readonly Point[], x: number, z: number): number {
  physics.surround(x, z);
  const world = physics['world'];
  const free = points.filter(([px, py, pz]) => {
    const near = world.projectPoint({ x: px, y: py, z: pz }, true)?.point;
    return !near || Math.hypot(near.x - px, near.y - py, near.z - pz) > 0.2;
  });
  return free.length / points.length;
}

const inside = (
  { x, z, angle, width, depth, bottom, top }: Volume,
  [px, py, pz]: Point,
): boolean => {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const [dx, dz] = [px - x, pz - z];
  return (
    py > bottom &&
    py < top &&
    Math.abs(dx * c + dz * s) < depth / 2 - 0.01 &&
    Math.abs(dz * c - dx * s) < width / 2 - 0.01
  );
};

/** Largest distance from the sides of the boxes to something drawn, at body height. */
function invisible(volumes: readonly Volume[], points: readonly Point[], floor: number): number {
  let worst = 0;
  for (const volume of volumes) {
    const { x, z, angle, width, depth, bottom, top } = volume;
    const from = Math.max(bottom, floor + LOW);
    const to = Math.min(top, floor + HIGH);
    if (to - from < 0.1) continue;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    for (const [a, b] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const [u, v] = [(a * depth) / 2, (b * width) / 2];
      const side: Point = [x + u * c - v * s, (from + to) / 2, z + u * s + v * c];
      if (volumes.some((other) => other !== volume && inside(other, side))) continue;
      const near = Math.min(...points.map(([px, , pz]) => Math.hypot(px - side[0], pz - side[2])));
      worst = Math.max(worst, near);
    }
  }
  return worst;
}

/** Whoever holds the key to run ahead. */
const intent = {
  moveX: 0,
  moveZ: 1,
  sprint: true,
  jumpHeld: false,
  jump: false,
  interact: false,
  bicycle: false,
  sense: false,
  hint: false,
};

describe('things in the streets', () => {
  /** Kinds with walls of their own, and how much of them may be loose: leaves, cups and flags. */
  const KINDS = {
    bench: 0.15,
    cafe: 0.15,
    fountain: 0.05,
    spinner: 0.05,
    post: 0.05,
    library: 0.05,
    birdbath: 0.05,
    beehives: 0.05,
    stall: 0.15,
    pergola: 0.05,
    canopy: 0.05,
    orrery: 0.1,
  };

  it.each(Object.entries(KINDS))('stop the player where they are drawn: %s', (kind, loose) => {
    const some = plan.furniture.filter((item) => item.kind === kind);
    for (const item of [some[0], some[some.length >> 1]] as Furniture[]) {
      const points = drawn((out) => buildFurniture(out, item, 0), item.y);
      expect(points.length).toBeGreaterThan(20);
      expect(open(points, item.x, item.z)).toBeLessThan(loose);
      expect(invisible(furnitureWalls(item), points, item.y)).toBeLessThan(0.3);
    }
  });

  it('have solid lamps', () => {
    for (const lamp of plan.lamps.slice(0, 400).filter((_, i) => i % 40 === 0))
      expect(
        open(
          drawn((out) => buildLamp(out, lamp, 0), lamp.y),
          lamp.x,
          lamp.z,
        ),
      ).toBeLessThan(0.05);
  });

  it('have the terraces of the riddles', () => {
    const SITES = { solarsite: 0.1, lightsite: 0.03, tramsite: 0.1 };
    for (const [kind, loose] of Object.entries(SITES)) {
      const item = plan.furniture.find((other) => other.kind === kind)!;
      const points = drawn((out) => buildFurniture(out, item, 0), item.y + 0.3);
      expect(open(points, item.x, item.z)).toBeLessThan(loose);
    }
  });
});

describe('skyscrapers', () => {
  /** One of each family, without those that have an open hall on the ground. */
  const some = (): Lot[] => {
    const found = new Map<string, Lot>();
    for (const lot of plan.lots) {
      if (lot.roof !== 'tower' || lot.floors === 0) continue;
      const { family, open: hall } = describeTower(lot);
      if (!hall && !found.has(family)) found.set(family, lot);
    }
    return [...found.values()];
  };

  it('stop the player at every wall and column that is drawn', () => {
    const lots = some();
    expect(lots.length).toBe(7);
    for (const lot of lots) {
      const points = drawn((out) => buildTower(out, lot, 0, ground), lot.y);
      expect(open(points, lot.x, lot.z)).toBeLessThan(0.02);
      expect(invisible(towerProps(lot, ground), points, lot.y)).toBeLessThan(0.3);
    }
  });

  it('have columns that stop a walker and a bicycle', () => {
    const player = new Player(physics);
    const met = { walker: 0, rider: 0 };
    for (const lot of some().slice(0, 3)) {
      physics.surround(lot.x, lot.z);
      // The columns of the arcade
      const columns = towerProps(lot, ground).filter(
        ({ bottom, top, width, depth }) =>
          bottom < lot.y + 0.5 && top > lot.y + 3.5 && Math.max(width, depth) < 1.1,
      );
      for (const column of columns.slice(0, 8)) {
        const [dx, dz] = [column.x - lot.x, column.z - lot.z];
        const far = Math.hypot(dx, dz);
        const [ox, oz] = [dx / far, dz / far];
        const [x, z] = [column.x + ox * 2.5, column.z + oz * 2.5];
        for (const who of ['walker', 'rider'] as const) {
          player.teleport(x, Math.max(lot.y, ground(x, z)) + 0.1, z);
          let least = Infinity;
          for (let i = 0; i < 60; i++) {
            player.step(
              1 / 60,
              { ...intent, bicycle: who === 'rider' && i === 0 },
              Math.atan2(ox, oz),
              0,
            );
            const { x: px, z: pz } = player.position;
            least = Math.min(least, Math.hypot(px - column.x, pz - column.z));
          }
          expect(least).toBeGreaterThan(0.45);
          // The wheel keeps a rider further away. Beds of the yard may be in the way too.
          if (least < (who === 'rider' ? 1.5 : 0.95)) met[who]++;
        }
      }
    }
    expect(met.walker).toBeGreaterThan(10);
    expect(met.rider).toBeGreaterThan(10);
  });
});

describe('skybridges', () => {
  it('have rings that are solid where they are drawn, beside the walkway', () => {
    for (const bridge of plan.skybridges) {
      const { from, to } = bridge;
      const length = bridgeLength(bridge);
      const [ux, uz] = [(to.x - from.x) / length, (to.z - from.z) / length];
      const out = new SurfaceBuilder();
      buildSkybridge(out, bridge, 0);
      const { position } = out.build();
      for (const { x, z, bottom, top } of skybridgeRings(bridge)) {
        const y = (bottom + top) / 2;
        let near = Infinity;
        for (let i = 0; i < position.length; i += 3)
          near = Math.min(
            near,
            Math.hypot(position[i]! - x, (position[i + 1]! - y) / 3, position[i + 2]! - z),
          );
        expect(near).toBeLessThan(0.3);
        const along = (x - from.x) * ux + (z - from.z) * uz;
        const across = Math.abs((z - from.z) * ux - (x - from.x) * uz);
        expect(across).toBeGreaterThan(bridge.width / 2 - 0.1);
        expect(bottom).toBeLessThan(bridgeHeight(bridge, along / length) + 2.4);
      }
    }
    const [bridge] = plan.skybridges;
    physics.surround(bridge!.from.x, bridge!.from.z);
    const post = skybridgeRings(bridge!).find(({ top }) => top > bridge!.from.y + 1)!;
    const y = (post.bottom + post.top) / 2;
    const { angle } = post;
    // From the middle of the walkway to the side
    const [nx, nz] = [Math.sin(angle), -Math.cos(angle)];
    const side = Math.sign((post.x - bridge!.from.x) * nx + (post.z - bridge!.from.z) * nz);
    const hit = physics.ray(
      post.x - nx * side * 2,
      y,
      post.z - nz * side * 2,
      nx * side,
      0,
      nz * side,
      3,
    );
    expect(hit).toBeCloseTo(2 - post.width / 2, 1);
  });
});

describe('open houses', () => {
  it('let nobody climb where a body does not fit below the ceiling', () => {
    // The easel in this study is as high as a person. Whoever climbed it was stuck.
    const [x, z] = [-25.91, 484.86];
    physics.surround(x, z);
    const player = new Player(physics);
    for (let turn = -4; turn <= 4; turn++) {
      player.teleport(x, 8.45, z);
      const yaw = -Math.PI / 2 + turn * 0.1;
      for (let i = 0; i < 120; i++) player.step(1 / 60, intent, yaw, 0);
      const { x: px, y: py, z: pz } = player.position;
      expect(physics.ray(px, py + 0.2, pz, 0, 1, 0, 1.5)).toBeNull();
    }
  });

  it('let nobody step up into a ceiling', () => {
    // From the workbench a jump leads to a shelf with little room above it.
    const player = new Player(physics);
    physics.surround(388.76, 176.66);
    for (let turn = -2; turn <= 2; turn++) {
      player.teleport(388.76, 12.75, 176.66);
      for (let i = 0; i < 90; i++) {
        const beat = i % 40;
        const jump = { jump: beat === 20, jumpHeld: beat > 19 && beat < 30 };
        player.step(1 / 60, { ...intent, ...jump }, 1.22 + turn * 0.0025, 0);
      }
      const { x, y, z } = player.position;
      expect(physics.ray(x, y + 0.9, z, 0, 1, 0, 0.84)).toBeNull();
    }
  });
});

describe('ways over the water', () => {
  it('have railings on both sides', () => {
    for (const bridge of plan.bridges) {
      const { points } = bridge;
      const i = points.length >> 1;
      const [a, b] = [points[i - 1]!, points[i]!];
      const [x, y, z] = [0, 1, 2].map((k) => (a[k]! + b[k]!) / 2) as [number, number, number];
      physics.surround(x, z);
      for (const rail of bridgeRails(bridge)) {
        const spot = { x: rail.x, y: rail.y - 0.4, z: rail.z };
        const near = physics['world'].projectPoint(spot, true)!.point;
        expect(Math.hypot(near.x - spot.x, near.y - spot.y, near.z - spot.z)).toBeLessThan(0.1);
      }
      // The way itself stays free.
      const middle = physics['world'].projectPoint({ x, y: y + 0.9, z }, true)!.point;
      expect(Math.hypot(middle.x - x, middle.y - y - 0.9, middle.z - z)).toBeGreaterThan(0.6);
    }
  });

  it('stand on arches with solid feet', () => {
    const bridge = plan.bridges.find(({ grand }) => grand)!;
    const feet = archVolumes(bridge);
    expect(feet.length).toBeGreaterThan(20);
    physics.surround(bridge.x, bridge.z);
    for (const { x, z, bottom, top } of feet) {
      const middle = { x, y: (bottom + top) / 2, z };
      expect(physics['world'].projectPoint(middle, true)!.isInside).toBe(true);
    }
    // They stand beside the way.
    for (const { x, z } of feet) {
      const away = Math.min(...bridge.points.map(([px, , pz]) => Math.hypot(px - x, pz - z)));
      expect(away).toBeGreaterThan(bridge.width / 2);
    }
  });

  it('leave side streets open', () => {
    // The street `canal-cross-1-0` meets this bridge from the side.
    const bridge = plan.bridges.find(({ x, z }) => Math.hypot(x + 521, z - 319) < 3)!;
    const { x, z } = bridge;
    physics.surround(x, z);
    const free = (px: number, pz: number): boolean => {
      const from = { x: px, y: plan.height.sample(px, pz) + 1.3, z: pz };
      const near = physics['world'].projectPoint(from, true)!.point;
      return Math.hypot(near.x - px, near.y - from.y, near.z - pz) > 0.3;
    };
    for (const at of [323, 324, 325, 326]) expect(free(-517.3, at), `z ${at}`).toBe(true);
    // Only a small part of all railings is left out.
    const metres = (rails: ReturnType<typeof bridgeRails>): number =>
      rails.reduce((sum, { length }) => sum + length, 0);
    for (const one of plan.bridges) {
      const whole = metres(bridgeRails({ ...one, gaps: [[], []] }));
      const share = metres(bridgeRails(one)) / whole;
      expect(share).toBeGreaterThan(0.55);
    }
  });
});
