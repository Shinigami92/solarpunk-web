import { beforeAll, describe, expect, it } from 'vitest';
import { createGoals } from '../src/gameplay/goals.ts';
import type { Intent } from '../src/player/input.ts';
import { Physics } from '../src/player/physics.ts';
import { Player } from '../src/player/player.ts';
import { buildCrossing, givesWay } from '../src/world/crossings/index.ts';
import {
  clearance,
  crossingStrips,
  crossingVolumes,
  halfAt,
  wayAt,
} from '../src/world/crossings/shape.ts';
import { Actors } from '../src/world/life/actors.ts';
import { Crowd } from '../src/world/life/crowd.ts';
import {
  type Crossing,
  GENTLE,
  planCrossings,
  toCity,
  toCrossing,
} from '../src/world/plan/crossings.ts';
import { type CityPlan, createPlan } from '../src/world/plan/plan.ts';
import { footprint } from '../src/world/street/kinds.ts';
import { SurfaceBuilder } from '../src/world/surface.ts';
import { scatterChunk } from '../src/world/vegetation/scatter.ts';
import { TREE_KINDS } from '../src/world/vegetation/kinds.ts';
import { chunkIndex } from '../src/world/chunks.ts';

const STEP = 1 / 60;
let plan: CityPlan;
let physics: Physics;

const intent = (changes: Partial<Intent> = {}): Intent => ({
  moveX: 0,
  moveZ: 0,
  sprint: false,
  jumpHeld: false,
  jump: false,
  interact: false,
  bicycle: false,
  sense: false,
  hint: false,
  ...changes,
});

const nameOf = (c: Crossing): string => `${c.kind} at ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`;
const bridges = (): Crossing[] => plan.crossings.filter(({ kind }) => kind !== 'pads');

/** Somebody who stands still next to one of the ends. */
function visitor(c: Crossing, x: number, z = 0): Player {
  const player = new Player(physics);
  const [px, pz] = toCity(c, x, z);
  player.teleport(px, (x < 0 ? c.from : c.to) + 0.6, pz);
  for (let i = 0; i < 40; i++) player.step(STEP, intent(), 0, 0);
  return player;
}

/** One step towards a place. Returns the distance that is left. */
function head(player: Player, c: Crossing, x: number, z: number, changes: Partial<Intent>): number {
  const [tx, tz] = toCity(c, x, z);
  const { position } = player;
  player.step(STEP, intent(changes), Math.atan2(position.x - tx, position.z - tz), 0);
  return Math.hypot(position.x - tx, position.z - tz);
}

beforeAll(async () => {
  plan = createPlan();
  physics = await Physics.create(plan);
});

describe('ways over the water', () => {
  it('finds a place for all of them, with every kind', () => {
    expect(plan.crossings).toHaveLength(9);
    expect(new Set(plan.crossings.map(({ kind }) => kind)).size).toBe(6);
  });

  it('is the same every time and moves nothing', () => {
    const before = JSON.stringify([plan.lots, plan.furniture, plan.lamps, plan.quays]);
    const ground = plan.height.data.slice();
    expect(planCrossings(plan)).toEqual(plan.crossings);
    expect(JSON.stringify([plan.lots, plan.furniture, plan.lamps, plan.quays])).toBe(before);
    expect(plan.height.data).toEqual(ground);
    expect(createGoals({ ...plan, crossings: [] })).toEqual(createGoals(plan));
  });

  it('leaves no long way between two of them', () => {
    const longest = (id: string, from = -Infinity, to = Infinity): number => {
      const { line, halfWidth } = plan.waters.find((water) => water.id === id)!;
      const places = [...plan.bridges, ...plan.crossings].flatMap(({ x, z }) => {
        let best = halfWidth + 1;
        let at: number | undefined;
        for (let i = 0; i < line.at.length; i++) {
          const away = Math.hypot(line.x[i]! - x, line.z[i]! - z);
          if (away < best) [best, at] = [away, line.at[i]!];
        }
        return at === undefined ? [] : [at];
      });
      const all = [Math.max(0, from), ...places, Math.min(line.length, to)]
        .filter((at) => at >= from && at <= to)
        .toSorted((a, b) => a - b);
      return Math.max(...all.slice(1).map((at, i) => at - all[i]!));
    };
    // The first metres of a canal belong to the mouth at the river.
    expect(longest('canal-outer', 50)).toBeLessThan(112);
    expect(longest('canal-cross')).toBeLessThan(112);
    expect(longest('canal-link')).toBeLessThan(112);
    // From the first bridge of the river to the last one
    expect(longest('river', 620, 1768)).toBeLessThan(335);
  });

  it('starts and ends on solid ground', () => {
    const wrong = plan.crossings.flatMap((c) =>
      (
        [
          [c.start - 0.9, c.from],
          [c.end + 0.9, c.to],
        ] as const
      ).flatMap(([x, y]) => {
        const { grounded, mode, position } = visitor(c, x);
        const step = Math.abs(position.y - y);
        return grounded && mode === 'walk' && step < 0.35 ? [] : [`${nameOf(c)}: ${step}`];
      }),
    );
    expect(wrong).toEqual([]);
  });

  it('keeps clear of houses, gardens, furniture and lamps', () => {
    const inside = (
      dx: number,
      dz: number,
      angle: number,
      hx: number,
      hz: number,
      space: number,
    ): boolean => {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      return Math.abs(dx * c + dz * s) < hx + space && Math.abs(dz * c - dx * s) < hz + space;
    };
    const hits = new Set<string>();
    for (const c of plan.crossings) {
      const near = <T extends { x: number; z: number }>(items: readonly T[]): T[] =>
        items.filter((item) => Math.hypot(item.x - c.x, item.z - c.z) < 60);
      const lots = near(plan.lots);
      const furniture = near(plan.furniture);
      const lamps = near(plan.lamps);
      for (let x = c.start - 1.2; x <= c.end + 1.2; x += 0.5) {
        for (const side of [-1, 0, 1]) {
          const [px, pz] = toCity(c, x, side * halfAt(c, x));
          for (const { x: lx, z: lz, facing, depth, width } of lots) {
            if (inside(px - lx, pz - lz, facing, depth / 2, width / 2, 0.3))
              hits.add(`${nameOf(c)}, lot`);
          }
          for (const item of furniture) {
            const { hx, hz } = footprint(item.kind, item.size);
            if (hx === 0) continue;
            if (inside(px - item.x, pz - item.z, item.angle, hx, hz, 0.3))
              hits.add(`${nameOf(c)}, ${item.kind}`);
          }
          if (lamps.some((lamp) => Math.hypot(lamp.x - px, lamp.z - pz) < 0.6))
            hits.add(`${nameOf(c)}, lamp`);
        }
      }
    }
    expect([...hits]).toEqual([]);
  });

  it('has two metres of free height over the whole walkway', () => {
    const hits = new Set<string>();
    for (const c of bridges()) {
      const parts = crossingVolumes(c).filter(({ walkable }) => !walkable);
      for (let x = c.start; x <= c.end; x += 0.2) {
        for (const z of [-0.45, 0, 0.45]) {
          const [px, pz] = toCity(c, x, z);
          const y = wayAt(c, x);
          for (const part of parts) {
            const dx = px - part.x;
            const dz = pz - part.z;
            const cos = Math.cos(part.angle);
            const sin = Math.sin(part.angle);
            const hit =
              Math.abs(dx * cos + dz * sin) < part.depth / 2 + 0.3 &&
              Math.abs(dz * cos - dx * sin) < part.width / 2 + 0.3 &&
              part.top > y + 0.1 &&
              part.bottom < y + 2;
            if (hit) hits.add(`${nameOf(c)}, ${x.toFixed(1)}`);
          }
        }
      }
    }
    expect([...hits]).toEqual([]);
  });

  it('has no tree on it or right in front of it', () => {
    const close: string[] = [];
    for (const c of plan.crossings) {
      const cx = chunkIndex(c.x);
      const cz = chunkIndex(c.z);
      for (const dx of [-1, 0, 1]) {
        for (const dz of [-1, 0, 1]) {
          for (const plant of scatterChunk(plan, cx + dx, cz + dz, false)) {
            if (!TREE_KINDS.includes(plant.kind) || givesWay(plan.crossings, plant)) continue;
            let away = Infinity;
            for (let x = c.start - 1.5; x <= c.end + 1.5; x += 0.5) {
              const [px, pz] = toCity(c, x, 0);
              away = Math.min(away, Math.hypot(plant.x - px, plant.z - pz));
            }
            if (away < c.width / 2 + 0.6) close.push(`${nameOf(c)}, ${plant.kind}`);
          }
        }
      }
    }
    expect(close).toEqual([]);
  });

  it('has no resident in its way, except those who cross it', () => {
    const { residents } = new Crowd(plan, new Actors(), 1);
    const ways = residents.map(({ route, x, y, z }) =>
      route
        ? Array.from(route.x, (rx, i) => [rx, route.y[i]!, route.z[i]!] as const)
        : [[x, y, z] as const],
    );
    const blocked = new Set<string>();
    const used = new Set<string>();
    for (const c of bridges()) {
      const inside = (px: number, pz: number, beyond: number, beside: number): boolean => {
        const [x, z] = toCrossing(c, px, pz);
        return Math.max(c.start - x, x - c.end) < beyond && Math.abs(z) < halfAt(c, x) + beside;
      };
      for (const way of ways) {
        if (!way.every(([x, , z]) => inside(x, z, 1.2, -0.3))) {
          if (way.some(([x, , z]) => inside(x, z, 0.6, 0.6))) blocked.add(nameOf(c));
          continue;
        }
        used.add(nameOf(c));
        // Their feet are on the walkway.
        const off = way.map(([px, y, pz]) => {
          const [x] = toCrossing(c, px, pz);
          return x > c.start && x < c.end ? Math.abs(y - wayAt(c, x)) : 0;
        });
        expect(Math.max(...off)).toBeLessThan(0.02);
      }
    }
    expect([...blocked]).toEqual([]);
    expect(used.size).toBeGreaterThanOrEqual(5);
  });

  it('lets the boats pass', () => {
    const hits = new Set<string>();
    for (const c of plan.crossings) {
      const lanes =
        c.face > 8
          ? [
              { at: 4.6, half: 0.6, high: 1.4 },
              { at: 9.2, half: 1.45, high: 2.7 },
            ]
          : [{ at: (c.face + 0.5) * 0.42, half: 0.5, high: 1.35 }];
      for (const { at, half, high } of lanes) {
        for (let x = at - half; x <= at + half; x += 0.1) {
          for (const side of [-x, x]) {
            const free =
              c.kind === 'pads'
                ? c.pads.every((pad) => Math.abs(pad.x - side) > pad.r - 0.001)
                : clearance(c, side) > high;
            if (!free) hits.add(`${nameOf(c)}, ${side.toFixed(1)}`);
          }
        }
      }
    }
    expect([...hits]).toEqual([]);
  });

  it('is gentle enough for bicycles, except for the moon bridge and the arch', () => {
    const steep = bridges()
      .filter(({ kind }) => kind !== 'moon' && kind !== 'arch')
      .flatMap((c) =>
        crossingStrips(c)
          .filter(({ angle, slope }) => angle === c.angle && Math.abs(slope) > GENTLE + 0.006)
          .map(({ slope }) => `${nameOf(c)}: ${slope}`),
      );
    expect(steep).toEqual([]);
  });

  it('carries somebody who walks over it in both directions', () => {
    const failed: string[] = [];
    for (const c of bridges()) {
      for (const way of [1, -1]) {
        for (const aside of [-0.5, 0, 0.5]) {
          const from = way > 0 ? c.start - 0.9 : c.end + 0.9;
          const to = way > 0 ? c.end + 0.9 : c.start - 0.9;
          const player = visitor(c, from);
          let left = Infinity;
          let lowest = Infinity;
          let wet = false;
          const limit = (Math.abs(to - from) / 4.8 + 2) / STEP;
          let i = 0;
          for (; i < limit && left > 0.3; i++) {
            const along = Math.abs(from + way * i * STEP * 4.8);
            const z = along < Math.abs(from) - 1.5 ? aside : 0;
            // Looks a little ahead on its line, like somebody who follows the walkway.
            const [px, pz] = [player.position.x - c.x, player.position.z - c.z];
            const x = px * Math.cos(c.angle) + pz * Math.sin(c.angle);
            const next = way > 0 ? Math.min(to, x + 1.5) : Math.max(to, x - 1.5);
            head(player, c, next, Math.abs(next - to) < 2 ? 0 : z, { moveZ: 1 });
            left = Math.abs(x - to);
            lowest = Math.min(lowest, player.position.y);
            wet ||= player.mode !== 'walk';
          }
          const fell = lowest < Math.min(c.from, c.to, wayAt(c, 0)) - 0.4;
          if (left > 0.3 || wet || fell) {
            failed.push(`${nameOf(c)}, way ${way}, aside ${aside}: ${left.toFixed(1)} m left`);
          }
        }
      }
    }
    expect(failed).toEqual([]);
  });

  it('can be hopped over from leaf to leaf without getting wet', () => {
    const failed: string[] = [];
    for (const c of plan.crossings) {
      if (c.kind !== 'pads') continue;
      for (const way of [1, -1]) {
        const pads = way > 0 ? c.pads : c.pads.toReversed();
        const first = pads[0]!;
        const last = pads.at(-1)!;
        const player = visitor(c, way * (c.start - 0.7), first.z);
        const stops = [
          // The edge of the quay hangs over the leaves at the wall.
          ...pads.map((pad) => ({
            ...pad,
            x: Math.sign(pad.x) * Math.min(Math.abs(pad.x), c.face - 0.66),
          })),
          { ...last, x: way * (c.end + 0.9), y: way > 0 ? c.to : c.from },
        ];
        for (const [k, stop] of stops.entries()) {
          const before = stops[k - 1];
          // Leaves that touch each other are only steps. Everywhere else one jump has to do.
          const hop =
            before !== undefined &&
            k < pads.length &&
            Math.hypot(stop.x - before.x, stop.z - before.z) > before.r + stop.r + 0.15;
          let left = Infinity;
          let jumped = -1;
          let wet = false;
          const there = (): boolean =>
            player.grounded && left < 0.35 && Math.abs(player.position.y - stop.y) < 0.1;
          for (let i = 0; i < 150 && !there(); i++) {
            const [bx, bz] = before ? toCity(c, before.x, before.z) : [0, 0];
            const away = Math.hypot(player.position.x - bx, player.position.z - bz);
            if (hop && jumped < 0 && away > before.r - 0.35) jumped = i;
            left = head(player, c, stop.x, stop.z, {
              // Slows down above the leaf.
              moveZ: Math.min(1, left / 0.6),
              jump: jumped === i,
              jumpHeld: jumped >= 0 && i - jumped < 8,
            });
            wet ||= player.mode !== 'walk';
          }
          if (wet || !there()) failed.push(`${nameOf(c)}, way ${way}, leaf ${k}`);
        }
      }
    }
    expect(failed).toEqual([]);
  });

  it('has short hops with a clear reserve', () => {
    const wide = plan.crossings.flatMap((c) =>
      c.pads.slice(1).flatMap((b, i) => {
        const a = c.pads[i]!;
        // Somebody who only walks jumps three and a half metres.
        const gap = Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r;
        return gap < 2.2 && Math.abs(a.y - b.y) < 0.46 ? [] : [`${nameOf(c)}, leaf ${i}`];
      }),
    );
    expect(wide).toEqual([]);
  });

  it('is drawn with few triangles, and with far fewer from a distance', () => {
    const heavy: string[] = [];
    for (const c of plan.crossings) {
      // The ways over the river are four times as long as the others.
      const most = c.face > 8 ? [11_000, 3500, 700, 400] : [6600, 2050, 700, 400];
      for (const lod of [0, 1, 2, 3] as const) {
        const out = new SurfaceBuilder();
        if (lod < 2) out.plants = [];
        buildCrossing(out, c, lod);
        const { index, position } = out.build();
        if (index.length / 3 > most[lod]! || !position.every(Number.isFinite)) {
          heavy.push(`${nameOf(c)}, level ${lod}: ${index.length / 3}`);
        }
      }
    }
    expect(heavy).toEqual([]);
  });
});
