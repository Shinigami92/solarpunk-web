import { describe, expect, it, vi } from 'vitest';
import { createDrops } from '../src/gameplay/drops.ts';
import { createGoals } from '../src/gameplay/goals.ts';
import { createRings } from '../src/gameplay/rings.ts';
import { createTowerLifts, terracePlaces } from '../src/gameplay/towers.ts';
import { Physics } from '../src/player/physics.ts';
import { createPlan } from '../src/world/plan/plan.ts';
import { SurfaceBuilder } from '../src/world/surface.ts';
import { describeTower } from '../src/world/towers/design.ts';
import { Draft } from '../src/world/towers/draft.ts';
import { gardens, gardenVolumes, heartsOf } from '../src/world/towers/gardens.ts';
import { buildWindWheel } from '../src/rendering/life/wind-wheels.ts';
import {
  drawHeart,
  HEART_ROOM,
  WIND_TALL,
  type Heart,
  type HeartKind,
} from '../src/world/towers/hearts.ts';
import { buildTower } from '../src/world/towers/tower.ts';
import { trunksOf } from '../src/world/vegetation/kinds.ts';
import type { Volume } from '../src/world/towers/volumes.ts';

const plan = createPlan();
const lots = plan.lots.filter(({ roof }) => roof === 'tower');
const goals = createGoals(plan);
const lifts = createTowerLifts(plan);
const volumes: Volume[] = [];
let slowest = 0;
let total = 0;
for (const lot of lots) {
  const start = performance.now();
  volumes.push(...gardenVolumes(lot));
  const time = performance.now() - start;
  slowest = Math.max(slowest, time);
  total += time;
}
// Trunks get their walls from the list of plants.
for (const lot of lots) {
  const out = new SurfaceBuilder();
  out.plants = [];
  gardens(new Draft(out, 0, lot.x, lot.y, lot.z, lot.facing), describeTower(lot), lot);
  for (const { x, y, z, radius, height } of trunksOf(out.plants))
    volumes.push({
      x,
      z,
      angle: 0,
      depth: radius * 2,
      width: radius * 2,
      bottom: y,
      top: y + height,
      walkable: false,
    });
}
const hearts = lots.flatMap((lot) => {
  const [c, s] = [Math.cos(lot.facing), Math.sin(lot.facing)];
  return heartsOf(lot).flatMap((heart) =>
    heart
      ? [
          {
            ...heart,
            x: lot.x + heart.x * c - heart.z * s,
            y: lot.y + heart.y,
            z: lot.z + heart.x * s + heart.z * c,
          },
        ]
      : [],
  );
});

/** Boxes that a ball of this size would touch. */
const touched = (x: number, y: number, z: number, r: number): Volume[] =>
  volumes.filter((v) => {
    if (y + r < v.bottom || y - r > v.top) return false;
    const [c, s] = [Math.cos(v.angle), Math.sin(v.angle)];
    const [dx, dz] = [x - v.x, z - v.z];
    return (
      Math.abs(dx * c + dz * s) < v.depth / 2 + r && Math.abs(dz * c - dx * s) < v.width / 2 + r
    );
  });

describe('hearts of the sky gardens', () => {
  it('fill the middle of many gardens, with every kind among them', () => {
    expect(hearts.length).toBeGreaterThan(90);
    const kinds = new Set(hearts.map(({ kind }) => kind));
    expect([...kinds].toSorted()).toEqual(Object.keys(HEART_ROOM).toSorted());
    for (const lot of lots) {
      const own = heartsOf(lot);
      expect(heartsOf(lot)).toEqual(own);
      const high = own.flatMap((heart) => (heart ? [heart.kind] : []));
      // Neighbours above each other are never the same.
      high.forEach((kind, i) => expect(kind).not.toBe(high[i + 1]));
    }
  });

  it('stay out of the places where people land, and out of the way of seeds', () => {
    const wrong: string[] = [];
    for (const { x, y, z } of [...lots.flatMap(terracePlaces), ...goals.seeds, ...goals.hearts])
      if (touched(x, y + 1, z, 0.5).length > 0) wrong.push(`${x} ${y} ${z}`);
    expect(wrong).toEqual([]);
  });

  it('leave the cabins of the lifts room', () => {
    const wrong: string[] = [];
    for (const { path } of lifts)
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1]!, path[i]!];
        for (let t = 0; t <= 1; t += 0.02) {
          const at = [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t] as const;
          if (touched(at[0], at[1] + 1, at[2], 0.65).length > 0)
            wrong.push(at.map((v) => v.toFixed(1)).join(' '));
        }
      }
    expect(wrong).toEqual([]);
  });

  it('leave the flight from a roof to its first ring free', () => {
    const wrong: string[] = [];
    // Every trail starts at a roof, 34 m before its first ring.
    for (const school of [lifts[0]!, lifts[9]!])
      for (const ring of createRings(plan, lifts, school)) {
        expect(touched(ring.x, ring.y, ring.z, 5)).toEqual([]);
        if (ring.index > 0) continue;
        const { roof } = lifts.toSorted(
          (a, b) =>
            Math.hypot(a.roof.x - ring.x, a.roof.z - ring.z) -
            Math.hypot(b.roof.x - ring.x, b.roof.z - ring.z),
        )[0]!;
        for (let t = 0; t <= 1; t += 0.03) {
          const [x, z] = [roof.x + (ring.x - roof.x) * t, roof.z + (ring.z - roof.z) * t];
          const y = roof.y + 1.6 + (ring.y - roof.y - 1.6) * t;
          // Low things are no obstacle, because a flight starts with a jump.
          for (const wall of touched(x, y, z, 0.5).filter(({ top, bottom }) => top - bottom > 0.8))
            wrong.push(`${x.toFixed(1)} ${y.toFixed(1)} ${z.toFixed(1)} ${wall.top - wall.bottom}`);
        }
      }
    expect(wrong).toEqual([]);
  });

  it('do not stand in the drops of light', () => {
    const drops = createDrops(plan, goals, lifts);
    expect(drops.filter(({ x, y, z }) => touched(x, y, z, 0.3).length > 0)).toEqual([]);
  });
});

describe('walls of the garden furniture', () => {
  it('stand on the terraces and are small', () => {
    expect(volumes.length).toBeGreaterThan(1500);
    for (const { width, depth, top, bottom } of volumes) {
      expect(Math.max(width, depth)).toBeLessThan(6.2);
      expect(top).toBeGreaterThan(bottom);
      expect(top - bottom).toBeLessThan(5.1);
    }
  });

  it('are the same as in the picture', () => {
    const seen: number[][] = [];
    const spy = vi
      .spyOn(Draft.prototype, 'barrier')
      .mockImplementation((...args) => void seen.push(args.slice(3).map(Number)));
    for (const lot of lots.slice(0, 12)) {
      const out = new SurfaceBuilder();
      out.plants = [];
      seen.length = 0;
      buildTower(out, lot, 0, () => lot.y);
      const walls = gardenVolumes(lot);
      expect(walls.length).toBe(seen.length);
      walls.forEach((v, i) => {
        const [hx, hz, bottom, top] = seen[i]!;
        expect(v.depth).toBeCloseTo(hx! * 2, 6);
        expect(v.width).toBeCloseTo(hz! * 2, 6);
        expect(v.top - v.bottom).toBeCloseTo(top! - bottom!, 6);
      });
    }
    spy.mockRestore();
  });

  it('are found quickly, because the player waits for them', () => {
    // Six times slower computers still stay below a tenth of a second for one tower.
    expect(total / lots.length).toBeLessThan(15);
    expect(slowest).toBeLessThan(90);
    console.log(`${(total / lots.length).toFixed(1)} ms per tower, slowest ${slowest.toFixed(1)}`);
  });
});

describe('the player', () => {
  it('bumps into a heart, and stands free where the lift ends', async () => {
    const physics = await Physics.create(plan);
    for (const wanted of ['stars', 'wind']) {
      const { x, y, z } = hearts.find(({ kind }) => kind === wanted)!;
      physics.surround(x, z);
      expect(physics.ray(x + 1.9, y + 0.7, z, -1, 0, 0, 5)).toBeLessThan(1.9);
    }
    for (const { roof } of lifts.slice(0, 12)) {
      physics.surround(roof.x, roof.z);
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const free = physics.ray(roof.x, roof.y + 0.9, roof.z, Math.cos(a), 0, Math.sin(a), 5);
        expect(free ?? 5).toBeGreaterThan(1.1);
      }
    }
  });
});

describe('drawing a heart', () => {
  const draw = (kind: HeartKind, lod: number, r = HEART_ROOM[kind][1]) => {
    const heart: Heart = { kind, x: 0, y: 0, z: 0, r, room: r, turn: 0, seed: 7 };
    const out = new SurfaceBuilder();
    if (lod < 2) out.plants = [];
    drawHeart(new Draft(out, lod, 0, 0, 0, 0), heart);
    return out.build();
  };

  it('stays inside its circle and costs little from afar', () => {
    for (const kind of Object.keys(HEART_ROOM) as HeartKind[])
      for (const r of HEART_ROOM[kind]) {
        const { position, normal, index, fine } = draw(kind, 0, r);
        for (let i = 0; i < position.length; i += 3) {
          expect(Math.hypot(position[i]!, position[i + 2]!)).toBeLessThan(r + 0.36);
          expect(position[i + 1]!).toBeGreaterThan(-0.05);
          expect(Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!)).toBeCloseTo(1, 2);
        }
        const near = Array.from(fine ?? []).reduce((sum, value) => sum + value, 0);
        expect(index.length / 3 - near).toBeLessThan(1500);
        expect(draw(kind, 1).index.length / 3).toBeLessThan(330);
        expect(draw(kind, 2).index.length / 3).toBeLessThan(330);
        expect(draw(kind, 3).index.length).toBe(0);
      }
  });
});

describe('sculptures in the wind', () => {
  it('turn above the heads of people and stay above their bed', () => {
    const { position, index } = buildWindWheel();
    let reach = 0;
    for (let i = 0; i < position.length; i += 3)
      reach = Math.max(reach, Math.hypot(position[i]!, position[i + 1]!));
    expect(reach).toBeLessThan(HEART_ROOM.wind[0]);
    expect(WIND_TALL - reach).toBeGreaterThan(2.3);
    expect(index.length / 3).toBeLessThan(2200);
  });
});
