import type { CityPlan } from '../plan/plan.ts';
import { SpatialHash } from '../plan/raster.ts';
import { clamp, Random, smoothstep } from '../random.ts';
import type { FreeSpace } from './places.ts';

const SEED = 7741;
/** Metres around the player in which flocks live, and where they appear. */
const RANGE = 78;
const NEAREST = 34;
/** Distances at which birds fly off, for a slow player and for somebody who walks by. */
const SHY = 2.9;
const PASSER = 1.5;
/** Metres per second in the air. */
const SPEED = 8.5;
const HOP = 0.2;

export interface Bird {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  /** 1 with folded wings, 0 with open ones. */
  fold: number;
  /** Angle of the wings in the air. */
  beat: number;
  species: number;
  scale: number;
  /** True right after the bird has moved to another flock without flying there. */
  jumped: boolean;
}

interface Point {
  x: number;
  y: number;
  z: number;
}

interface Perch extends Point {
  /** Lamps have room for one or two, the ground for a whole flock. */
  high: boolean;
  /** Direction in which the lamp points. */
  along: number;
  taken: boolean;
}

interface Member {
  bird: Bird;
  /** Seconds until the bird does something else. */
  wait: number;
  /** Seconds of the current hop or bite. */
  act: number;
  biting: boolean;
  phase: number;
  hop: { fx: number; fz: number; tx: number; tz: number };
  flight: { from: Point; to: Point; time: number; length: number; arc: number; side: number };
}

interface Flock {
  perch: Perch | undefined;
  high: boolean;
  members: Member[];
  flying: boolean;
}

interface Walker {
  x: number;
  z: number;
}

/** Sizes of sparrows, tits, robins and doves. */
const SIZES = [1.05, 0.95, 1, 1.55] as const;

/**
 * Small birds near the player. They look for crumbs on the paving, sit on lamps, and fly off as soon
 * as somebody comes too close.
 */
export class Birds {
  readonly birds: Bird[] = [];
  /** Called when a flock takes off. */
  onScare: ((place: Point, count: number) => void) | undefined;
  private readonly plan: CityPlan;
  private readonly free: FreeSpace;
  private readonly perches = new SpatialHash<Perch>(32);
  private readonly flocks: Flock[] = [];
  private readonly rng = new Random(SEED);
  private last: Point | undefined;

  constructor(plan: CityPlan, free: FreeSpace, amount: number) {
    this.plan = plan;
    this.free = free;
    this.findPerches();
    const flocks = Math.round(11 * amount);
    for (let i = 0; i < flocks; i++) {
      const high = i % 3 === 2;
      const species = i % 4;
      const count = high ? this.rng.int(1, 2) : this.rng.int(3, species === 3 ? 5 : 7);
      this.flocks.push({
        perch: undefined,
        high,
        flying: false,
        members: Array.from({ length: count }, () => this.member(species)),
      });
    }
  }

  private member(species: number): Member {
    const point = { x: 0, y: -100, z: 0 };
    const bird: Bird = {
      ...point,
      yaw: 0,
      pitch: 0,
      roll: 0,
      fold: 1,
      beat: 0,
      species,
      scale: 0,
      jumped: true,
    };
    this.birds.push(bird);
    return {
      bird,
      wait: this.rng.range(0, 2),
      act: 0,
      biting: false,
      phase: this.rng.range(0, 6),
      hop: { fx: 0, fz: 0, tx: 0, tz: 0 },
      flight: { from: { ...point }, to: { ...point }, time: 0, length: 0, arc: 0, side: 0 },
    };
  }

  private findPerches(): void {
    const { plan, rng } = this;
    for (const { x, y, z, angle, height } of plan.lamps) {
      const reach = height * 0.365;
      this.perches.add(x, z, {
        x: x + Math.cos(angle) * reach,
        y: y + height + 0.12,
        z: z + Math.sin(angle) * reach,
        high: true,
        along: angle,
        taken: false,
      });
    }
    // Paving at the edge of streets and squares, where crumbs are and few people walk.
    for (const { line, width } of plan.streets) {
      for (let i = 3; i < line.x.length - 3; i += 4) {
        const side = rng.chance(0.5) ? 1 : -1;
        const dx = line.x[i + 1]! - line.x[i - 1]!;
        const dz = line.z[i + 1]! - line.z[i - 1]!;
        const long = Math.hypot(dx, dz) || 1;
        const out = (width / 2 - rng.range(0.9, 1.7)) * side;
        const x = line.x[i]! - (dz / long) * out;
        const z = line.z[i]! + (dx / long) * out;
        if (!this.stands(x, z, 0.9) || this.free.slope(x, z) > 0.12) continue;
        const y = plan.height.sample(x, z);
        this.perches.add(x, z, { x, y, z, high: false, along: 0, taken: false });
      }
    }
  }

  private stands(x: number, z: number, radius: number): boolean {
    const edge = this.plan.streetEdge.sample(x, z);
    return edge < -0.25 && this.free.isFree(x, z, radius);
  }

  /** A free perch in a ring around the player, preferably on the other side of `away`. */
  private search(player: Point, high: boolean, near: number, away?: Point): Perch | undefined {
    let best: Perch | undefined;
    let score = -Infinity;
    this.perches.some(player.x, player.z, RANGE - 6, (perch) => {
      if (perch.taken || perch.high !== high || Math.abs(perch.y - player.y) > 45) return false;
      const distance = Math.hypot(perch.x - player.x, perch.z - player.z);
      if (distance < near || distance > RANGE - 6) return false;
      let value = this.rng.next();
      if (away) {
        const jump = Math.hypot(perch.x - away.x, perch.z - away.z);
        // A short flight away from the player looks best.
        value -= Math.abs(jump - 26) / 14;
      }
      if (value > score) {
        score = value;
        best = perch;
      }
      return false;
    });
    return best;
  }

  /** Place of one bird of a flock around its perch. */
  private seat(perch: Perch, index: number): Point {
    if (perch.high) {
      const shift = index * 0.32 - 0.12;
      return {
        x: perch.x + Math.cos(perch.along) * shift,
        y: perch.y,
        z: perch.z + Math.sin(perch.along) * shift,
      };
    }
    for (let i = 0; i < 6; i++) {
      const a = this.rng.range(0, Math.PI * 2);
      const r = 0.25 + Math.sqrt(this.rng.next()) * 1.5;
      const x = perch.x + Math.cos(a) * r;
      const z = perch.z + Math.sin(a) * r;
      if (this.stands(x, z, 0.12)) return { x, y: this.plan.height.sample(x, z), z };
    }
    return { x: perch.x, y: perch.y, z: perch.z };
  }

  private settle(flock: Flock, perch: Perch): void {
    if (flock.perch) flock.perch.taken = false;
    perch.taken = true;
    flock.perch = perch;
  }

  /** Puts a flock somewhere that nobody looks at closely. */
  private appear(flock: Flock, player: Point): void {
    const perch = this.search(player, flock.high, NEAREST);
    if (!perch) return;
    this.settle(flock, perch);
    flock.flying = false;
    flock.members.forEach((member, i) => {
      const { bird } = member;
      Object.assign(bird, this.seat(perch, i));
      bird.yaw = this.rng.range(0, Math.PI * 2);
      bird.pitch = bird.roll = bird.beat = 0;
      bird.fold = 1;
      bird.scale = SIZES[bird.species]! * this.rng.range(0.92, 1.08);
      bird.jumped = true;
      member.act = 0;
    });
  }

  private takeOff(flock: Flock, player: Point): void {
    const old = flock.perch!;
    const perch = this.search(player, flock.high, 12, old);
    if (!perch) return;
    this.settle(flock, perch);
    flock.flying = true;
    const count = flock.members.length;
    this.onScare?.(old, count);
    flock.members.forEach((member, i) => {
      const { bird, flight } = member;
      flight.from = { x: bird.x, y: bird.y, z: bird.z };
      flight.to = this.seat(perch, i);
      const way = Math.hypot(flight.to.x - bird.x, flight.to.y - bird.y, flight.to.z - bird.z);
      flight.length = Math.max(1.2, way / SPEED) * this.rng.range(0.92, 1.12);
      // Not all of them notice at the same moment.
      flight.time = -this.rng.range(0, 0.32);
      flight.arc = Math.min(8, 1.6 + way * 0.16) * this.rng.range(0.8, 1.2);
      flight.side = this.rng.range(-0.12, 0.12) * way;
      member.act = 0;
    });
  }

  private isDisturbed(perch: Perch, player: Point, speed: number, people: readonly Walker[]) {
    const height = Math.abs(perch.y - player.y);
    const shy = perch.high ? 2.4 : Math.min(10, SHY + speed * 0.38);
    if (height < shy + 1 && Math.hypot(perch.x - player.x, perch.z - player.z) < shy) return true;
    if (perch.high) return false;
    return people.some(({ x, z }) => Math.hypot(perch.x - x, perch.z - z) < PASSER);
  }

  /** `people` are those who walk near the player. */
  update(player: Point, delta: number, people: readonly Walker[]): void {
    if (delta <= 0) return;
    const { last } = this;
    const moved = last ? Math.hypot(player.x - last.x, player.y - last.y, player.z - last.z) : 0;
    // Travelling with the map frightens nobody.
    const speed = moved > 4 ? 0 : moved / delta;
    this.last = { x: player.x, y: player.y, z: player.z };
    for (const flock of this.flocks) {
      const { perch } = flock;
      if (!perch || Math.hypot(perch.x - player.x, perch.z - player.z) > RANGE) {
        this.appear(flock, player);
        continue;
      }
      if (flock.flying) {
        for (const member of flock.members) this.fly(member, delta);
        flock.flying = flock.members.some(({ flight }) => flight.time < flight.length);
        continue;
      }
      if (this.isDisturbed(perch, player, speed, people)) this.takeOff(flock, player);
      else for (const member of flock.members) this.rest(member, perch, delta);
    }
  }

  private fly(member: Member, delta: number): void {
    const { bird, flight } = member;
    flight.time += delta;
    if (flight.time <= 0) return;
    const { from, to, length, arc, side } = flight;
    const t = clamp(flight.time / length, 0, 1);
    const place = (s: number): Point => {
      // Quick at the start, slow at the end.
      const w = s < 1 ? 1 - (1 - s) ** 1.35 : 1;
      const lift = Math.sin(Math.PI * w ** 0.75) * arc;
      const bend = Math.sin(Math.PI * w) * side;
      const [dx, dz] = [to.x - from.x, to.z - from.z];
      const long = Math.hypot(dx, dz) || 1;
      return {
        x: from.x + dx * w - (dz / long) * bend,
        y: from.y + (to.y - from.y) * w + lift,
        z: from.z + dz * w + (dx / long) * bend,
      };
    };
    const now = place(t);
    const next = place(Math.min(1, t + 0.03));
    const ground = Math.hypot(next.x - now.x, next.z - now.z);
    const landing = smoothstep(0.86, 1, t);
    if (ground > 0.01) {
      const yaw = Math.atan2(next.x - now.x, next.z - now.z);
      const turn = Math.atan2(Math.sin(yaw - bird.yaw), Math.cos(yaw - bird.yaw));
      bird.yaw += turn * (1 - Math.exp(-14 * delta));
      bird.roll = clamp(-turn * 1.4, -0.7, 0.7) * (1 - landing);
      // They lean back to brake.
      bird.pitch = clamp(-Math.atan2(next.y - now.y, ground) * 0.7, -0.9, 0.7) - landing * 0.75;
    }
    Object.assign(bird, now);
    member.phase += delta * (landing > 0 ? 88 : 68);
    bird.beat = Math.sin(member.phase) * 0.85 + 0.15;
    bird.fold = 1 - smoothstep(0, 0.06, t) * (1 - smoothstep(0.985, 1, t));
    if (t < 1) return;
    bird.pitch = bird.roll = bird.beat = 0;
    member.wait = this.rng.range(0.3, 2);
  }

  /** Looks around, hops and picks crumbs. */
  private rest(member: Member, perch: Perch, delta: number): void {
    const { bird, hop } = member;
    if (member.act > 0) {
      member.act = Math.max(0, member.act - delta);
      if (member.biting) {
        const t = 1 - member.act / 0.34;
        bird.pitch = Math.sin(Math.PI * t) * 0.95;
      } else {
        const t = 1 - member.act / HOP;
        bird.x = hop.fx + (hop.tx - hop.fx) * t;
        bird.z = hop.fz + (hop.tz - hop.fz) * t;
        bird.y = this.plan.height.sample(bird.x, bird.z) + Math.sin(Math.PI * t) * 0.045;
        bird.pitch = -0.2 * Math.sin(Math.PI * t);
      }
      return;
    }
    bird.pitch = 0;
    member.wait -= delta;
    if (member.wait > 0) return;
    const { rng } = this;
    member.wait = rng.range(0.12, perch.high ? 3.5 : 1.1);
    const what = rng.next();
    if (perch.high || what < 0.28) {
      // A quick look to another side.
      bird.yaw += rng.range(-0.8, 0.8);
      return;
    }
    if (what < 0.62) {
      member.biting = true;
      member.act = 0.34;
      return;
    }
    // Hops lead back to the others when a bird has gone too far.
    const [bx, bz] = [perch.x - bird.x, perch.z - bird.z];
    const home = Math.hypot(bx, bz) > 1.6;
    const yaw = home ? Math.atan2(bx, bz) : bird.yaw + rng.range(-0.9, 0.9);
    const far = rng.range(0.1, 0.24);
    hop.tx = bird.x + Math.sin(yaw) * far;
    hop.tz = bird.z + Math.cos(yaw) * far;
    if (!this.stands(hop.tx, hop.tz, 0.08)) {
      bird.yaw += 2;
      return;
    }
    hop.fx = bird.x;
    hop.fz = bird.z;
    bird.yaw = yaw;
    member.biting = false;
    member.act = HOP;
  }
}
