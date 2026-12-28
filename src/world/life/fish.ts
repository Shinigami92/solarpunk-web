import type { CityPlan } from '../plan/plan.ts';
import { clamp, lerp, Random } from '../random.ts';
import type { Critter } from './critters.ts';

interface Place {
  x: number;
  y: number;
  z: number;
}

interface Fish {
  critter: Critter;
  vx: number;
  vy: number;
  vz: number;
  /** Place in the school. */
  phase: number;
  aside: number;
  high: number;
  pace: number;
  /** 1 right after something has frightened it. */
  fear: number;
}

interface School {
  home: { x: number; z: number } | undefined;
  heading: number;
  time: number;
  /** Seconds until it looks for water again. */
  rest: number;
  members: Fish[];
}

const RANGE = 58;
const NEAREST = 7;
/** The bed has to be lower than this. */
const DEEP = -1.35;
/** Distance to the bed and to the surface. */
const ROOM = 0.28;
const SPEED = 0.55;
const SHY = 2.4;

/** Schools of fish in the river, in the canals and in the sea, always close to the player. */
export class Shoals {
  readonly critters: Critter[];
  private readonly plan: CityPlan;
  private readonly rng = new Random(4431);
  private readonly schools: School[];

  constructor(plan: CityPlan, amount: number) {
    this.plan = plan;
    const { rng } = this;
    this.schools = Array.from({ length: Math.round(6 * amount) }, (_, i) => ({
      home: undefined,
      heading: rng.range(0, Math.PI * 2),
      time: rng.range(0, 40),
      rest: rng.range(0, 1),
      members: Array.from({ length: [3, 14, 8][i % 3]! }, () => ({
        critter: {
          x: 0,
          y: -100,
          z: 0,
          yaw: 0,
          pitch: 0,
          roll: 0,
          scale: 0,
          species: i % 3,
          beat: rng.range(0, 6),
          jumped: true,
        },
        vx: 0,
        vy: 0,
        vz: 0,
        phase: rng.range(0, Math.PI * 2),
        aside: Math.sqrt(rng.range(0.05, 1)) * (i % 3 === 1 ? 1.7 : 1.3),
        high: rng.range(0, 1),
        pace: rng.range(0.8, 1.2),
        fear: 0,
      })),
    }));
    this.critters = this.schools.flatMap(({ members }) => members.map((fish) => fish.critter));
  }

  private wet(x: number, z: number): boolean {
    const { height, water } = this.plan;
    // The field of the water knows nothing about the sea.
    return height.sample(x, z) < DEEP && (water.edge.sample(x, z) < -1.6 || z > 1000);
  }

  private settle(school: School, player: Place): void {
    const { rng } = this;
    school.rest = rng.range(0.3, 1);
    for (let i = 0; i < 6; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(NEAREST, RANGE - 16);
      const x = player.x + Math.cos(a) * r;
      const z = player.z + Math.sin(a) * r;
      if (!this.wet(x, z)) continue;
      const crowded = this.schools.some(
        ({ home }) => home && Math.hypot(home.x - x, home.z - z) < 6,
      );
      if (crowded) continue;
      school.home = { x, z };
      for (const fish of school.members) {
        const { critter: c } = fish;
        c.jumped = true;
        const [dx, dz] = [Math.cos(fish.phase) * fish.aside, Math.sin(fish.phase) * fish.aside];
        // Close to a bank they start in the middle.
        const share = this.plan.height.sample(x + dx, z + dz) < DEEP ? 1 : 0.1;
        c.x = x + dx * share;
        c.z = z + dz * share;
        c.y = lerp(this.plan.height.sample(c.x, c.z) + ROOM, -ROOM, fish.high);
        c.scale = 0.001;
        fish.vx = fish.vy = fish.vz = 0;
      }
      return;
    }
  }

  /** The school follows the water and turns back before a bank. */
  private lead(school: School, home: { x: number; z: number }, delta: number): void {
    school.time += delta;
    school.heading += Math.sin(school.time * 0.23) * 0.3 * delta;
    for (let i = 0; i < 9; i++) {
      // To both sides in turn, further each time.
      const turn = Math.ceil(i / 2) * (i % 2 === 0 ? 1 : -1) * 0.38;
      const heading = school.heading + turn;
      const dx = Math.sin(heading);
      const dz = Math.cos(heading);
      if (!this.wet(home.x + dx * 3.2, home.z + dz * 3.2)) continue;
      school.heading += turn * Math.min(1, delta * 2.5);
      home.x += dx * SPEED * delta;
      home.z += dz * SPEED * delta;
      return;
    }
    school.heading += delta;
  }

  /** `swims` tells whether the player is in the water, where fish are afraid. */
  update(player: Place, delta: number, swims: boolean): void {
    if (delta <= 0) return;
    for (const school of this.schools) {
      const { home, members } = school;
      if (!home || Math.hypot(home.x - player.x, home.z - player.z) > RANGE) {
        school.home = undefined;
        for (const { critter: c } of members) c.scale = 0;
        school.rest -= delta;
        if (school.rest <= 0) this.settle(school, player);
        continue;
      }
      this.lead(school, home, delta);
      for (const fish of members) this.swim(fish, school, home, player, delta, swims);
    }
  }

  private swim(
    fish: Fish,
    { time }: School,
    home: { x: number; z: number },
    player: Place,
    delta: number,
    swims: boolean,
  ): void {
    const { critter: c, phase, aside, pace } = fish;
    const bed = this.plan.height.sample(c.x, c.z);
    const angle = phase + time * 0.21 * pace;
    const x = home.x + Math.cos(angle) * aside + Math.sin(time * 0.6 + phase) * 0.35;
    const z = home.z + Math.sin(angle) * aside + Math.cos(time * 0.5 + phase * 2) * 0.35;
    const share = clamp(fish.high + Math.sin(time * 0.4 + phase) * 0.15, 0, 1);
    const y = lerp(bed + ROOM, -ROOM, share * 0.85);
    let wantX = (x - c.x) * 0.9;
    let wantY = (y - c.y) * 0.8;
    let wantZ = (z - c.z) * 0.9;
    const awayX = c.x - player.x;
    const awayY = c.y - (player.y + 0.5);
    const awayZ = c.z - player.z;
    const distance = Math.hypot(awayX, awayY, awayZ) || 1;
    if (swims && distance < SHY) fish.fear = 1;
    fish.fear = Math.max(0, fish.fear - delta * 0.7);
    if (fish.fear > 0.3) {
      const push = (3.4 * fish.fear) / distance;
      wantX += awayX * push;
      wantY += awayY * push * 0.3;
      wantZ += awayZ * push;
    }
    const most = (fish.fear > 0.3 ? 3.2 : 0.95) * pace;
    const size = Math.hypot(wantX, wantY, wantZ);
    const limit = size > most ? most / size : 1;
    const ease = 1 - Math.exp(-(2 + fish.fear * 6) * delta);
    fish.vx = lerp(fish.vx, wantX * limit, ease);
    fish.vy = lerp(fish.vy, wantY * limit, ease);
    fish.vz = lerp(fish.vz, wantZ * limit, ease);
    const nextX = c.x + fish.vx * delta;
    const nextZ = c.z + fish.vz * delta;
    // Nothing drives them onto the bank.
    if (this.plan.height.sample(nextX, nextZ) < -0.8) {
      c.x = nextX;
      c.z = nextZ;
    } else fish.vx = fish.vz = 0;
    const below = this.plan.height.sample(c.x, c.z);
    c.y = clamp(c.y + fish.vy * delta, Math.min(below + 0.12, -0.2), -0.12);
    const flat = Math.hypot(fish.vx, fish.vz);
    if (flat > 0.03) {
      const yaw = Math.atan2(fish.vx, fish.vz);
      const turn = Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw));
      c.yaw += c.jumped ? turn : turn * (1 - Math.exp(-6 * delta));
      c.roll = lerp(c.roll, clamp(-turn * 0.5, -0.5, 0.5), 1 - Math.exp(-5 * delta));
    }
    c.pitch = lerp(c.pitch, clamp(-fish.vy * 0.6, -0.5, 0.5), 1 - Math.exp(-4 * delta));
    c.beat += delta * (3.5 + Math.hypot(flat, fish.vy) * 7);
    c.scale = Math.min(1, c.scale + delta * 1.5);
  }
}
