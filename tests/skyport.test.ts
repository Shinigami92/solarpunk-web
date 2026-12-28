import { beforeAll, describe, expect, it } from 'vitest';
import { createDrops } from '../src/gameplay/drops.ts';
import { createGoals } from '../src/gameplay/goals.ts';
import { createRings } from '../src/gameplay/rings.ts';
import { createTowerLifts } from '../src/gameplay/towers.ts';
import { buildAirLoops, buildDroneLanes } from '../src/world/life/air.ts';
import { Airline, buildAirway, FLOOR, GATE, onAirway } from '../src/world/life/airline.ts';
import { GONDOLA, halfAt } from '../src/world/life/gondola.ts';
import {
  BERTH,
  deckOutline,
  EDGE,
  FOOT,
  HIGH,
  isGap,
  onPort,
  PORT,
  portGround,
  railing,
  STAIRS,
  TERRACE,
} from '../src/world/life/skyport.ts';
import { lotHeight } from '../src/world/greybox.ts';
import { chunkIndex } from '../src/world/chunks.ts';
import { createPlan, type CityPlan } from '../src/world/plan/plan.ts';
import { landmarkVolumes } from '../src/world/towers/landmark.ts';
import { skybridgeVolumes } from '../src/world/towers/skybridge.ts';
import { towerVolumes, type Volume } from '../src/world/towers/volumes.ts';
import { PLANT_SIZE } from '../src/world/vegetation/kinds.ts';
import { distanceToLot, scatterChunk } from '../src/world/vegetation/scatter.ts';

let plan: CityPlan;
let ground = 0;
beforeAll(() => {
  plan = createPlan();
  ground = portGround(plan);
});

const spot = () => ({ x: 0, y: 0, z: 0 });
/** Half of the space that a ship takes to its sides, with its fins. */
const WINGS = 17;
/** From the origin of a ship down to the flowers below its gondola, and up to its fin. */
const BELOW = 11.5;
const ABOVE = 9.5;

/** Flat distance from a place to a volume. */
function gap(v: Volume, x: number, z: number): number {
  const c = Math.cos(v.angle);
  const s = Math.sin(v.angle);
  const dx = x - v.x;
  const dz = z - v.z;
  return Math.hypot(
    Math.max(0, Math.abs(dx * c + dz * s) - v.depth / 2),
    Math.max(0, Math.abs(dz * c - dx * s) - v.width / 2),
  );
}

describe('the place of the sky port', () => {
  const foot = STAIRS.steps[0][0];

  it('is free of houses, streets, water and furniture', () => {
    for (const lot of plan.lots) expect(distanceToLot(lot, PORT.x, PORT.z)).toBeGreaterThan(18);
    expect(plan.streetEdge.sample(PORT.x, PORT.z)).toBeGreaterThan(foot + 3);
    expect(plan.water.edge.sample(PORT.x, PORT.z)).toBeGreaterThan(foot + 3);
    for (const { x, z } of [...plan.furniture, ...plan.lamps])
      expect(Math.hypot(x - PORT.x, z - PORT.z)).toBeGreaterThan(foot + 3);
  });

  it('has a terrace above the lawn, and stairs that begin at the ground', () => {
    const heightAt = (a: number, r: number): number => {
      const { x, z } = onPort(ground, Math.cos(a) * r, 0, Math.sin(a) * r);
      return plan.height.sample(x, z) - ground;
    };
    for (let i = 0; i < 24; i++) {
      const y = heightAt((i / 24) * Math.PI * 2, TERRACE);
      // Blades of grass are shorter than that, and the wall reaches down far enough.
      expect(y).toBeLessThan(FOOT - 0.42);
      expect(y).toBeGreaterThan(-0.9);
    }
    const [low, high] = STAIRS.steps;
    for (let i = 0; i <= 12; i++) {
      const a = STAIRS.from + ((STAIRS.to - STAIRS.from) * i) / 12;
      expect(low[1] - heightAt(a, low[0])).toBeGreaterThan(0.1);
      expect(low[1] - heightAt(a, low[0])).toBeLessThan(0.75);
      expect(high[1] - heightAt(a, high[0])).toBeGreaterThan(0.4);
    }
  });

  it('keeps away from trees, seeds, flowers, rings and lifts', () => {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const cx = chunkIndex(PORT.x + dx * 30);
        const cz = chunkIndex(PORT.z + dz * 30);
        for (const { kind, x, z, scale } of scatterChunk(plan, cx, cz, false)) {
          const { radius, height } = PLANT_SIZE[kind];
          if (height * scale < 1.2) continue;
          expect(Math.hypot(x - PORT.x, z - PORT.z) - radius * scale).toBeGreaterThan(foot);
        }
      }
    }
    const goals = createGoals(plan);
    const lifts = createTowerLifts(plan);
    const places = [
      ...goals.seeds,
      ...goals.hearts,
      ...createDrops(plan, goals, lifts),
      ...lifts.map(({ foot: place }) => place),
      ...createRings(plan, lifts, lifts[0]!),
    ];
    for (const { x, z } of places) expect(Math.hypot(x - PORT.x, z - PORT.z)).toBeGreaterThan(30);
  });

  it('has a railing all around, except for the gangway and the springboard', () => {
    const pieces = railing();
    const outline = deckOutline(400, -0.16);
    let open = 0;
    for (const [x, z] of outline) {
      const near = pieces.some(([ax, az, bx, bz]) => {
        const t = Math.min(
          1,
          Math.max(
            0,
            ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2),
          ),
        );
        return Math.hypot(ax + (bx - ax) * t - x, az + (bz - az) * t - z) < 0.1;
      });
      if (near) continue;
      open++;
      expect(isGap(x * 1.001, z)).toBe(true);
    }
    // Two gaps of less than 2.2 m
    expect(open).toBeGreaterThan(8);
    expect(open).toBeLessThan(26);
  });
});

describe('the way of the airships', () => {
  it('ends right beside the deck, straight and level', () => {
    const way = buildAirway(plan);
    const [here, ahead, behind] = [spot(), spot(), spot()];
    onAirway(way, 0, here);
    const berth = onPort(ground, BERTH, HIGH - FLOOR, -GATE);
    expect(Math.hypot(here.x - berth.x, here.y - berth.y, here.z - berth.z)).toBeLessThan(0.02);
    // The gondola slides along the edge without touching it.
    expect(BERTH - halfAt(GATE) - EDGE).toBeGreaterThan(0.8);
    for (let at = -34; at <= 34; at += 2) {
      onAirway(way, at, here);
      onAirway(way, at + 9, ahead);
      onAirway(way, at - 9, behind);
      expect(Math.abs(here.z - berth.z)).toBeLessThan(0.05);
      expect(Math.abs(here.y - berth.y)).toBeLessThan(0.1);
      expect(Math.abs(ahead.z - behind.z)).toBeLessThan(0.1);
    }
  });

  it('leads past everything that stands in the city', () => {
    const { x, y, z } = buildAirway(plan);
    const high: Volume[] = [
      ...landmarkVolumes(plan.height.sample(0, 0)),
      ...plan.skybridges.flatMap(skybridgeVolumes),
      // Crowns and masts stand on the highest terraces.
      ...plan.lots
        .filter(({ roof, floors }) => roof === 'tower' && floors > 0)
        .flatMap((lot) => {
          const volumes = towerVolumes(lot);
          const top = Math.max(...volumes.map((v) => v.top));
          return volumes.map((v) => (v.top > top - 8 ? Object.assign(v, { top: v.top + 20 }) : v));
        }),
    ];
    const low = plan.lots.filter(({ roof, floors }) => roof !== 'tower' && floors > 0);
    for (let i = 0; i < x.length; i += 2) {
      const [px, py, pz] = [x[i]!, y[i]!, z[i]!];
      for (const v of high) {
        if (v.top < py - BELOW || v.bottom > py + ABOVE) continue;
        expect(gap(v, px, pz)).toBeGreaterThan(WINGS + 3);
      }
      for (const lot of low) {
        if (Math.abs(lot.x - px) > 30 || Math.abs(lot.z - pz) > 30) continue;
        expect(lot.y + lotHeight(lot.floors) + 8).toBeLessThan(py - BELOW);
      }
      for (const [dx, dz] of [
        [0, 0],
        [WINGS, 0],
        [0, WINGS],
        [-WINGS, 0],
        [0, -WINGS],
      ] as const) {
        // Nothing grows higher than 20 m.
        expect(py - BELOW - plan.height.sample(px + dx, pz + dz)).toBeGreaterThan(21);
      }
      // The big turbine of the wind site with its blades
      expect(Math.hypot(px + 500, pz + 690)).toBeGreaterThan(80);
    }
  });

  it('keeps apart from the whales that never land, and from the drones', () => {
    const way = buildAirway(plan);
    for (const loop of buildAirLoops(plan)) {
      for (let i = 0; i < way.x.length; i += 4) {
        for (let k = 0; k < loop.x.length; k++) {
          const flat = Math.hypot(way.x[i]! - loop.x[k]!, way.z[i]! - loop.z[k]!);
          if (flat > 55) continue;
          expect(Math.abs(way.y[i]! - loop.y[k]!)).toBeGreaterThan(24);
        }
      }
    }
    const lanes = buildDroneLanes(plan, 130);
    expect(lanes.length).toBeGreaterThan(80);
    for (const { from, to, arch } of lanes) {
      for (let s = 0; s <= 24; s++) {
        const t = s / 24;
        const px = from[0] + (to[0] - from[0]) * t;
        const py = from[1] + (to[1] - from[1]) * t + arch * 4 * t * (1 - t);
        const pz = from[2] + (to[2] - from[2]) * t;
        for (let i = 0; i < way.x.length; i += 3) {
          if (Math.abs(way.y[i]! - py) > 13) continue;
          expect(Math.hypot(way.x[i]! - px, way.z[i]! - pz)).toBeGreaterThan(17);
        }
      }
    }
  });
});

describe('the timetable', () => {
  const STEP = 1 / 30;

  it('brings a ship about once a minute', () => {
    const line = new Airline(plan);
    const arrivals: number[] = [];
    const departures: number[] = [];
    let time = 0;
    line.onEvent = (event) => {
      if (event === 'arrive') arrivals.push(time);
      if (event === 'depart') departures.push(time);
    };
    for (; time < 900; time += STEP) line.update(STEP);
    expect(arrivals[0]).toBeLessThan(40);
    for (let i = 1; i < arrivals.length; i++) {
      expect(arrivals[i]! - departures[i - 1]!).toBeLessThan(62);
    }
    // Whoever waits on the deck gets the next one sooner.
    line.called = true;
    const from = arrivals.length;
    for (; time < 1300; time += STEP) line.update(STEP);
    for (let i = from + 1; i < arrivals.length; i++) {
      expect(arrivals[i]! - departures[i - 1]!).toBeLessThan(45);
    }
  });

  it('flies evenly, and ships never touch each other', () => {
    const line = new Airline(plan);
    const poses = line.ships.map(() => ({ x: 0, y: 0, z: 0, yaw: 0 }));
    const [ship] = line.ships;
    line.rider = ship;
    const pose = { x: 0, y: 0, z: 0, yaw: 0 };
    line.update(STEP);
    let before = { ...line.pose(ship!, pose) };
    let speed: number | undefined;
    let [turning, jolt, closest] = [0, 0, Infinity];
    for (let time = 0; time < 420; time += STEP) {
      line.update(STEP);
      line.pose(ship!, pose);
      const turn = Math.atan2(Math.sin(pose.yaw - before.yaw), Math.cos(pose.yaw - before.yaw));
      turning = Math.max(turning, Math.abs(turn) / STEP);
      const way = Math.hypot(pose.x - before.x, pose.y - before.y, pose.z - before.z) / STEP;
      jolt = Math.max(jolt, Math.abs(way - (speed ?? way)));
      speed = way;
      before = { ...pose };
      line.ships.forEach((other, i) => line.pose(other, poses[i]!));
      for (let i = 0; i < poses.length; i++) {
        for (let k = 0; k < i; k++) {
          const flat = Math.hypot(poses[i]!.x - poses[k]!.x, poses[i]!.z - poses[k]!.z);
          closest = Math.min(closest, flat);
        }
      }
    }
    expect(turning).toBeLessThan(0.115);
    // Nobody on board falls over.
    expect(jolt).toBeLessThan(0.12);
    expect(closest).toBeGreaterThan(GONDOLA.length + 45);
  });
});
