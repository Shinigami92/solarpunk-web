import { FACE } from '../plan/crossings.ts';
import type { CityPlan } from '../plan/plan.ts';
import { clamp, Random } from '../random.ts';
import type { FreeSpace } from './places.ts';

/** One small animal, ready to be drawn. Its mesh looks towards +z. */
export interface Critter {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  scale: number;
  species: number;
  /** Angle of the wings. */
  beat: number;
  /** True right after it has appeared somewhere else. */
  jumped: boolean;
}

interface Place {
  x: number;
  y: number;
  z: number;
}

const critter = (species: number): Critter => ({
  x: 0,
  y: -100,
  z: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  scale: 0,
  species,
  beat: 0,
  jumped: true,
});

const turnTo = (from: number, to: number, share: number): number =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * share;

/** How awake a place has to be for butterflies. */
const AWAKE = 0.6;
const NEAREST = 3;
const FARTHEST = 30;

interface Flutter {
  critter: Critter;
  home: { x: number; z: number };
  phase: number;
  pace: number;
  shown: number;
  /** Seconds until it looks for a place again. */
  rest: number;
}

/** Butterflies over the flowers of blocks that have woken up. */
export class Butterflies {
  readonly critters: Critter[];
  private readonly plan: CityPlan;
  private readonly free: FreeSpace;
  private readonly rng = new Random(5519);
  private readonly all: Flutter[];

  constructor(plan: CityPlan, free: FreeSpace, amount: number) {
    this.plan = plan;
    this.free = free;
    const { rng } = this;
    this.all = Array.from({ length: Math.round(26 * amount) }, (_, i) => ({
      critter: critter(i % 4),
      home: { x: 0, z: 0 },
      phase: rng.range(0, 60),
      pace: rng.range(0.8, 1.25),
      shown: 0,
      rest: rng.range(0, 2),
    }));
    this.critters = this.all.map((one) => one.critter);
  }

  private settle(one: Flutter, player: Place, bloomAt: (x: number, z: number) => number): void {
    const { rng, plan, free } = this;
    one.rest = rng.range(0.4, 1.4);
    for (let i = 0; i < 4; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = NEAREST + Math.sqrt(rng.next()) * (FARTHEST - NEAREST - 4);
      const x = player.x + Math.cos(a) * r;
      const z = player.z + Math.sin(a) * r;
      if (bloomAt(x, z) < AWAKE || plan.streetEdge.sample(x, z) < 0.5) continue;
      if (plan.water.edge.sample(x, z) < 1 || !free.isFree(x, z, 1.6)) continue;
      if (Math.abs(plan.height.sample(x, z) - player.y) > 12) continue;
      one.home = { x, z };
      one.critter.jumped = true;
      one.shown = 0.001;
      return;
    }
  }

  update(player: Place, delta: number, bloomAt: (x: number, z: number) => number): void {
    if (delta <= 0) return;
    for (const one of this.all) {
      const { critter: c, home, pace } = one;
      if (one.shown === 0) {
        c.scale = 0;
        one.rest -= delta;
        if (one.rest <= 0) this.settle(one, player, bloomAt);
        continue;
      }
      one.phase += delta * pace;
      const t = one.phase;
      const away = Math.hypot(home.x - player.x, home.z - player.z);
      const stays = away < FARTHEST && bloomAt(home.x, home.z) >= AWAKE * 0.9;
      one.shown = clamp(one.shown + (stays ? delta : -delta) / 0.7, 0, 1);
      // Two circles of different size make a way that never looks like a circle.
      const x = home.x + Math.sin(t * 0.61) * 1.3 + Math.sin(t * 1.73 + 2) * 0.55;
      const z = home.z + Math.cos(t * 0.53 + 1) * 1.3 + Math.sin(t * 2.11) * 0.45;
      const high = 0.95 + Math.sin(t * 0.83) * 0.4 + Math.sin(t * 5.3) * 0.07;
      const yaw = Math.atan2(x - c.x, z - c.z);
      c.yaw = c.jumped ? yaw : turnTo(c.yaw, yaw, 1 - Math.exp(-7 * delta));
      c.x = x;
      c.y = this.plan.height.sample(x, z) + high;
      c.z = z;
      c.pitch = -0.25;
      c.roll = Math.sin(t * 1.3) * 0.2;
      // They flap in short bursts and glide in between.
      const glide = Math.sin(t * 1.9) > 0.72 ? 0.12 : 1;
      c.beat = 0.35 + Math.sin(t * 27) * 0.95 * glide;
      c.scale = one.shown;
    }
  }
}

interface Pond {
  x: number;
  z: number;
  /** Direction of the water. */
  dx: number;
  dz: number;
  /** How far from the middle they swim, and how much they stray from there. */
  lane: number;
  stray: number;
}

interface Family {
  pond: Pond | undefined;
  members: { critter: Critter; along: number; aside: number; phase: number }[];
  time: number;
  pace: number;
  flee: number;
}

const DUCK_RANGE = 95;
const DUCK_NEAREST = 28;
/** Way to both sides of the middle of their stretch of water. */
const STRETCH = 7;

/** Ducks on canals and the river. Some of them lead their young. */
export class Ducks {
  readonly critters: Critter[];
  private readonly ponds: Pond[] = [];
  private readonly families: Family[];
  private readonly rng = new Random(9013);

  constructor(plan: CityPlan, amount: number) {
    const { rng } = this;
    for (const { line, halfWidth, kind } of plan.waters) {
      for (let i = 4; i < line.x.length - 4; i += 5) {
        const x = line.x[i]!;
        const z = line.z[i]!;
        const dx = line.x[i + 1]! - line.x[i - 1]!;
        const dz = line.z[i + 1]! - line.z[i - 1]!;
        const l = Math.hypot(dx, dz) || 1;
        if (Math.max(Math.abs(x), Math.abs(z)) > 980 || plan.water.edge.sample(x, z) > -2) continue;
        const near = (other: { x: number; z: number }, room: number): boolean =>
          Math.hypot(other.x - x, other.z - z) < room;
        // Stones, piers and sluices stand in the water there.
        if (plan.furniture.some((item) => near(item, 12))) continue;
        const pond = { x, z, dx: dx / l, dz: dz / l };
        // Canoes keep to both sides of a canal. On the river, all boats stay away from the banks.
        if (kind === 'canal') this.ponds.push({ ...pond, lane: 0, stray: 0.3 });
        else
          this.ponds.push({
            ...pond,
            lane: (halfWidth - FACE.river - 3) * (rng.chance(0.5) ? 1 : -1),
            stray: 1,
          });
      }
    }
    this.families = Array.from({ length: Math.round(5 * amount) }, (_, i) => {
      // All of them have young ones, because Emil waits for a picture of those.
      const young = 4;
      const old = i % 2 === 0 ? 1 : 2;
      return {
        pond: undefined,
        time: rng.range(0, 50),
        pace: rng.range(0.85, 1.15),
        flee: 0,
        members: Array.from({ length: old + young }, (__, k) => ({
          critter: critter(k >= old ? 2 : old === 1 ? 1 : k % 2),
          along: k < old ? -k * 0.75 : 0.25 - old * 0.75 - (k - old) * 0.27,
          aside: k < old ? (k % 2) * 0.5 - 0.25 : ((k % 2) - 0.5) * 0.18,
          phase: rng.range(0, 6),
        })),
      };
    });
    this.critters = this.families.flatMap(({ members }) => members.map((m) => m.critter));
  }

  private settle(family: Family, player: Place): void {
    const { rng } = this;
    const taken = new Set(this.families.map(({ pond }) => pond));
    const near = this.ponds.filter((pond) => {
      const distance = Math.hypot(pond.x - player.x, pond.z - player.z);
      if (distance < DUCK_NEAREST || distance > DUCK_RANGE - 10 || taken.has(pond)) return false;
      return [...taken].every(
        (other) => !other || Math.hypot(other.x - pond.x, other.z - pond.z) > 20,
      );
    });
    if (near.length === 0) return;
    family.pond = rng.pick(near);
    for (const { critter: c } of family.members) c.jumped = true;
  }

  update(player: Place, delta: number): void {
    if (delta <= 0) return;
    for (const family of this.families) {
      const { pond, pace, members } = family;
      const distance = pond ? Math.hypot(pond.x - player.x, pond.z - player.z) : Infinity;
      if (!pond || distance > DUCK_RANGE) {
        family.pond = undefined;
        for (const { critter: c } of members) c.scale = 0;
        this.settle(family, player);
        continue;
      }
      // Whoever swims towards them makes them hurry.
      const lead = members[0]!.critter;
      const close = Math.hypot(lead.x - player.x, lead.z - player.z) < 6 && player.y < 1.6;
      family.flee = clamp(family.flee + (close ? 2 : -0.5) * delta, 0, 1);
      family.time += delta * pace * (1 + family.flee * 2.2);
      const at = (time: number): [number, number] => {
        const s = Math.sin(time * 0.055 * 1.1) * STRETCH;
        const a = pond.lane + Math.sin(time * 0.11 + 1) * pond.stray;
        return [pond.x + pond.dx * s - pond.dz * a, pond.z + pond.dz * s + pond.dx * a];
      };
      for (const { critter: c, along, aside, phase } of members) {
        // The others follow on the same way, a little later.
        const time = family.time + along / 0.42;
        const [x, z] = at(time);
        const [nx, nz] = at(time + 0.4);
        const l = Math.hypot(nx - x, nz - z);
        const yaw = l > 1e-4 ? Math.atan2(nx - x, nz - z) : c.yaw;
        c.yaw = c.jumped ? yaw : turnTo(c.yaw, yaw, 1 - Math.exp(-3 * delta));
        c.x = x + Math.cos(yaw) * aside;
        c.z = z - Math.sin(yaw) * aside;
        const swell = family.time * 2.1 + phase;
        c.y = Math.sin(swell) * 0.012;
        c.pitch = Math.sin(swell * 0.7) * 0.03;
        c.roll = Math.sin(swell * 0.9 + 1) * 0.04;
        c.beat = Math.sin(swell * 1.7) * 0.5 + 0.5;
        c.scale = c.species === 2 ? 0.42 : 1;
      }
    }
  }
}
