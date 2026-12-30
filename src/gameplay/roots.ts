import { CONFIG } from '../config.ts';
import type { Intent } from '../player/input.ts';
import type { Player } from '../player/player.ts';
import { clamp, lerp, smoothstep } from '../world/random.ts';
import {
  EMERGE,
  GROUNDS,
  ISLAND,
  LANDING,
  RIDE_LENGTH,
  rideAt,
  rootOrigin,
  shoreAt,
  STONE,
  TOP,
  type Way,
} from '../world/roots/layout.ts';
import { MAIN_ROOTS, ROOT_LEVELS } from '../world/roots/levels.ts';
import { RootWalk, solve, type Refusal, type RootLevel } from '../world/roots/riddle.ts';
import { alongWay, onPlate, Paths, type Footing } from '../world/roots/walk.ts';
import type { Vec3 } from '../world/surface.ts';
import { LIFT_PLATE } from '../world/towers/hall.ts';
import type { Objective } from './guide.ts';

/** Everything about the root hall that a save has to remember. */
export interface RootsSave {
  /** Levels that are done. */
  solved: number;
  /** Where the light began in the current level, and the roots that it has crossed since. */
  start: number;
  way: number[];
}

export const NO_ROOTS: RootsSave = { solved: 0, start: 0, way: [] };

/** Reads a save of any age. Whatever doesn't fit is forgotten, and nothing else. */
export function rootsState(value: unknown): RootsSave {
  const { solved, start, way } = (value ?? {}) as Partial<RootsSave>;
  const whole = (n: unknown, most: number): n is number =>
    Number.isInteger(n) && (n as number) >= 0 && (n as number) <= most;
  if (!whole(solved, ROOT_LEVELS.length)) return { ...NO_ROOTS, way: [] };
  const level = ROOT_LEVELS[solved];
  const fits =
    level !== undefined &&
    whole(start, level.islands.length - 1) &&
    Array.isArray(way) &&
    way.every((root) => whole(root, level.roots.length - 1)) &&
    new RootWalk(level).replay(start, way);
  return fits ? { solved, start, way: [...way] } : { solved, start: 0, way: [] };
}

/** Seeds that the levels after the main ones have given. */
export const rootSeeds = ({ solved }: RootsSave): number => Math.max(0, solved - MAIN_ROOTS);

export interface RootsEvents {
  lift(down: boolean): void;
  arrive(down: boolean): void;
  /** The light wakes up on an island. */
  take(island: number): void;
  rest(): void;
  /** A root has drunk. `step` counts from 0, and `of` are all strands of the level. */
  cross(root: number, step: number, of: number): void;
  stuck(): void;
  solved(level: number, first: boolean): void;
  /** A flower carries the player over the lake. */
  carry(): void;
  /** The islands of a level come out of the lake. */
  rise(level: number): void;
  /** Something has changed that a save should know. */
  keep(): void;
  step(surface: 'stone' | 'wood'): void;
  jump(): void;
  land(speed: number): void;
}

/** Seconds of the ride, and of the first part, in which the player steps to the middle. */
const RIDE = 14;
const SETTLE = 0.9;
/** Distance to the plate in the hall of the lily from which it can be called. */
const CALL = LIFT_PLATE.radius + 0.25;
/** Seconds of the light that runs through all roots, of the flight, and until a level has risen. */
const JOY = 5.6;
const FLIGHT = 6.4;
const RISE = 4.2;
const { walk: pace } = CONFIG;

type Place = 'above' | 'down' | 'below' | 'up';
type Phase = 'play' | 'joy' | 'carry' | 'rise';

const COLOURS = ['gold', 'blue'] as const;
const ORDINARY = { x: 0, y: 0, z: 0 };

/** What helps to think about a level, before the game shows anything. */
export function thoughtOf(level: RootLevel): string {
  const arrows = level.roots.some(({ oneWay }) => oneWay);
  const odd = level.islands
    .map((_, i) =>
      level.roots.reduce((sum, { a, b, strands }) => sum + (a === i || b === i ? strands : 0), 0),
    )
    .filter((count) => count % 2 === 1).length;
  if (odd === 2)
    return 'Count the strands at each island. Two of them have an odd number: one is the beginning, the other the end.';
  if (arrows)
    return 'All islands have an even number of strands, so the light ends where it begins. Look at the arrows to find a good start.';
  return 'Count the strands at each island. All are even, so the light comes back to its beginning.';
}

/**
 * The hall below the Solar Lily: its lift, its lake and its riddle. Like in the old cistern, the
 * player really is far below the city, but no physics are involved.
 */
export class Roots {
  place: Place = 'above';
  phase: Phase = 'play';
  prompt = '';
  /** Whether a press of the key does something about it. */
  usable = false;
  /** True once the hall is built. The lift waits for that. */
  ready = false;
  /** True when somebody may want to go down soon. */
  wanted = false;
  /** Seconds since the ride or the current phase began. */
  time = 0;
  /** Seconds by which the picture is behind the last step, so that the plate moves as softly as the eyes. */
  behind = 0;
  /** Levels that are done. */
  solved = 0;
  /** An old level that is played once more. */
  private again: number | undefined;
  walk: RootWalk;
  paths: Paths;
  /** The player carries the light. Otherwise it waits on its island. */
  held = false;
  /** The root that drinks right now: how much of it, counted from the island with the light. */
  drink: { way: number; share: number } | undefined;
  /** What the help shows: an island or a root. */
  hint: { island?: number; root?: number } = {};
  readonly origin: { x: number; y: number; z: number };
  /** Place of the feet in the frame of the hall. */
  readonly feet = { ...ORDINARY };
  /** Where the feet were before the last step. */
  private readonly before = { ...ORDINARY };
  /** Where the eyes should turn, once. The caller takes it with `look`. */
  private wish: number | undefined;
  /** Steps of help: nothing, a thought, or the way itself. */
  private asked: 0 | 1 | 2 = 0;
  /** The help has found out that the light can't reach all roots any more. */
  private lost = false;
  private aim: 'plate' | 'light' | 'fly' | 'again' | undefined;
  private readonly player: Player;
  private readonly surround: (x: number, z: number) => void;
  private readonly opened: () => boolean;
  private readonly events: Partial<RootsEvents>;
  private readonly start = { ...ORDINARY };
  /** Where this class has put the player. Somewhere else means that they were taken away. */
  private readonly expected = { ...ORDINARY };
  /** `fetch` brings the player to the light, and `home` to the shore after a level. */
  private flight: { from: Vec3; to: Vec3; kind: 'fetch' | 'home' } | undefined;
  private emerged = false;
  private rise = 0;
  private air = 0;
  private stride = 0;
  private sinceJump = Infinity;

  constructor(
    ground: number,
    player: Player,
    /** True once the garden on the roofs is awake. */
    opened: () => boolean,
    surround: (x: number, z: number) => void,
    events: Partial<RootsEvents> = {},
  ) {
    this.origin = rootOrigin(ground);
    this.player = player;
    this.opened = opened;
    this.surround = surround;
    this.events = events;
    this.walk = new RootWalk(ROOT_LEVELS[0]!);
    this.paths = this.pathsOf(0);
  }

  /** Number of the level that lies in the lake. */
  get level(): number {
    return this.again ?? Math.min(this.solved, ROOT_LEVELS.length - 1);
  }

  /** True while the player is on the lift or in the hall. */
  get inside(): boolean {
    return this.place !== 'above';
  }

  /** Place of the feet in the picture, between the last two steps. */
  get seen(): { x: number; y: number; z: number } {
    const { feet, before } = this;
    const share = clamp(1 - this.behind / CONFIG.loop.step, 0, 1);
    return {
      x: lerp(before.x, feet.x, share),
      y: lerp(before.y, feet.y, share),
      z: lerp(before.z, feet.z, share),
    };
  }

  /** Metres that the plate has gone down on its way. */
  get metres(): number {
    return this.metresAt(this.time - this.behind);
  }

  private metresAt(time: number): number {
    if (this.place === 'above') return 0;
    if (this.place === 'below') return RIDE_LENGTH;
    const share = clamp((time - SETTLE) / (RIDE - SETTLE), 0, 1);
    // Soft at both ends, but fast in between
    const eased = lerp(share, smoothstep(0, 1, share), 0.8);
    return RIDE_LENGTH * (this.place === 'up' ? 1 - eased : eased);
  }

  private get below(): number {
    return TOP - rideAt(this.metresAt(this.time))[1];
  }

  /** 0 when all is dark, 1 for the normal picture. */
  get exposure(): number {
    if (this.place !== 'down' && this.place !== 'up') return 1;
    const { below } = this;
    return this.deep ? smoothstep(1.6, 3.8, below) : 1 - smoothstep(0.35, 1.5, below);
  }

  /** True while the hall is shown instead of the city. */
  get deep(): boolean {
    return this.place === 'below' || (this.inside && this.below > 1.55);
  }

  /** 0 while the islands lie in their places, 1 while they are below the lake. */
  get sunk(): number {
    if (this.phase === 'carry' && this.flight?.kind === 'home' && !this.over)
      return smoothstep(1.4, 5, this.time);
    return this.phase === 'rise' ? 1 - smoothstep(0.3, RISE - 0.3, this.time) : 0;
  }

  /** Every level is done, and none of them is played again. */
  private get over(): boolean {
    return this.again === undefined && this.solved >= ROOT_LEVELS.length;
  }

  /** From 0 to 1 while a flower carries the player, or undefined. */
  get flying(): number | undefined {
    return this.phase === 'carry' ? clamp(this.time / FLIGHT, 0, 1) : undefined;
  }

  /** Strands that have to drink, and those that are still dark. */
  get strands(): { all: number; left: number } {
    const sum = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0);
    return {
      all: sum(this.walk.level.roots.map(({ strands }) => strands)),
      left: sum(this.walk.left),
    };
  }

  /** A direction for the eyes, right after something new has come into view. */
  look(): number | undefined {
    const { wish } = this;
    this.wish = undefined;
    return wish;
  }

  private pathsOf(level: number): Paths {
    const paths = new Paths(GROUNDS[level]!);
    paths.open = (way) => this.isOpen(paths.ground.ways[way]!);
    return paths;
  }

  /** Whether feet may enter a way at this moment. */
  isOpen({ kind, index, a }: Way): boolean {
    const { walk, held } = this;
    if (this.phase !== 'play') return false;
    if (kind === 'jetty') return walk.asleep || walk.solved || walk.at === a;
    if (walk.asleep) return true;
    return held && walk.refuses(index) === undefined;
  }

  /** Advice for the corner of the screen. */
  get objective(): Objective | undefined {
    if (this.place !== 'below') return undefined;
    const { walk, phase } = this;
    if (phase === 'joy' || (phase === 'carry' && walk.solved))
      return { title: 'All roots bloom', text: '', stays: true };
    if (this.over)
      return {
        title: 'The roots remember',
        text: 'Every root of the Lily has drunk. At the stone with the plan you can let them sleep and wake them once more.',
        stays: true,
      };
    if (phase === 'rise')
      return { title: this.title, text: 'New roots rise from the lake.', stays: true };
    const { left } = this.strands;
    const state = `${left} left`;
    const say = (title: string, text: string): Objective & { state: string } => ({
      title,
      text,
      stays: true,
      help: true,
      state,
    });
    if (this.hint.root !== undefined && this.held)
      return say(this.title, 'The next root glitters white now, here and on the plan.');
    if (walk.asleep && this.hint.island !== undefined)
      return say(this.title, 'Begin on the island below the white beam.');
    if (walk.asleep) {
      const { hint } = walk.level;
      return say(this.title, this.asked > 0 ? thoughtOf(walk.level) : hint);
    }
    if (!this.held)
      return say(
        this.title,
        'Your light still waits on its island. Step to a jetty and let it fetch you.',
      );
    if (walk.stuck)
      return say('The light is stuck', 'Some roots are still dark, but none is open from here.');
    if (this.lost)
      return say(
        this.title,
        'From here the light can not reach all roots any more. Let it go and begin again.',
      );
    return say(this.title, this.asked > 0 ? thoughtOf(walk.level) : walk.level.hint);
  }

  private get title(): string {
    const { level } = this;
    if (level < MAIN_ROOTS) return `Roots of the Lily, ${level + 1} of ${MAIN_ROOTS}`;
    return `Deep roots, ${level - MAIN_ROOTS + 1} of ${ROOT_LEVELS.length - MAIN_ROOTS}`;
  }

  /** The player asks for help: first a thought, then the beginning, then the next root. */
  help(): void {
    const { walk } = this;
    if (this.place !== 'below' || this.phase !== 'play' || walk.solved) return;
    if (this.asked === 0) {
      this.asked = 1;
      return;
    }
    this.asked = 2;
    const answer = solve(walk);
    this.lost = !answer;
    if (!answer) this.hint = {};
    else this.hint = walk.asleep ? { island: answer.start } : { root: answer.way[0]! };
  }

  /** What was shown is over, but whoever has asked once gets the next step at once. */
  private forget(): void {
    this.hint = {};
    this.lost = false;
    if (this.asked > 1) this.asked = 1;
  }

  private say(prompt: string, aim?: Roots['aim']): void {
    this.prompt = prompt;
    this.aim = aim;
    this.usable = aim !== undefined;
  }

  /** Call once per frame. */
  update(): void {
    const { player, place } = this;
    const { x, y, z } = player.position;
    if (place === 'above') {
      this.search(x, y, z);
      return;
    }
    if (Math.hypot(x - this.expected.x, y - this.expected.y, z - this.expected.z) > 0.8) {
      // A journey with the map ends the visit.
      this.leave();
      return;
    }
    if (place === 'below' && this.phase === 'play') this.watch();
    else this.say('');
  }

  /** Text at the plate in the hall of the lily. */
  private search(x: number, y: number, z: number): void {
    this.say('');
    const far = Math.hypot(x - LIFT_PLATE.x, z - LIFT_PLATE.z);
    this.wanted = this.opened() && far < 45 && Math.abs(y - this.origin.y - TOP) < 30;
    if (far > CALL || Math.abs(y - this.origin.y - TOP) > 1) return;
    if (this.player.mode !== 'walk') return;
    if (!this.opened())
      this.say('The roots below are still dry. They wait for the rooftop garden.');
    else if (!this.ready) this.say('Something stirs far below. The plate is waking up.');
    else this.say('Sink down to the roots of the Lily', 'plate');
  }

  private leave(): void {
    this.place = 'above';
    this.say('');
    this.player.riding = false;
    this.held = false;
    this.drink = undefined;
    // Whatever was going on is over when somebody comes back.
    if (this.phase !== 'play') this.settle();
  }

  /** Shows the current level at once. */
  private settle(): void {
    this.phase = 'play';
    this.flight = undefined;
    if (this.walk.solved || this.paths.ground !== GROUNDS[this.level]) {
      this.again = undefined;
      this.begin();
    }
    this.paths.up = true;
  }

  /** Puts the roots of the current level into the lake. */
  private begin(): void {
    const { level } = this;
    this.walk = new RootWalk(ROOT_LEVELS[level]!);
    this.paths = this.pathsOf(level);
    this.held = false;
    this.forget();
    this.asked = 0;
    this.drink = undefined;
    if (this.over) {
      // After the last level everything stays awake.
      const { start, way } = solve(this.walk)!;
      this.walk.replay(start, way);
    }
  }

  /** Goes on up in the hall of the lily after a break, however deep the player was. */
  private keepSafe(): void {
    const { player, origin } = this;
    const far = LIFT_PLATE.r + 0.2;
    // Beside the plate, on the way to the next door
    const angle = LIFT_PLATE.angle + 0.34;
    Object.assign(player.safe, {
      x: Math.cos(angle) * far,
      y: origin.y + TOP + 0.05,
      z: Math.sin(angle) * far,
    });
  }

  private depart(place: 'down' | 'up'): void {
    this.place = place;
    this.time = 0;
    this.rise = 0;
    this.emerged = place === 'up';
    this.held = false;
    this.drink = undefined;
    Object.assign(this.start, this.player.position);
    Object.assign(this.expected, this.player.position);
    this.keepSafe();
    this.say('');
    this.events.lift?.(place === 'down');
  }

  /** Puts the player into the hall at once, for tests and pictures. */
  visit(x: number = LANDING.x, z: number = LANDING.z): void {
    this.place = 'below';
    this.rise = this.air = 0;
    Object.assign(this.feet, { x, y: this.paths.standAt(x, z), z });
    this.put();
    Object.assign(this.player.previous, this.player.position);
    this.keepSafe();
  }

  /** One step of the simulation. True while the player is on the lift or in the hall. */
  step(delta: number, intent: Intent, yaw: number): boolean {
    Object.assign(this.before, this.feet);
    if (this.place === 'above') {
      if (!intent.interact || this.aim !== 'plate') return false;
      this.depart('down');
    }
    const { player } = this;
    player.heading = yaw;
    player.lean = 0;
    if (this.place !== 'below') {
      this.ride(delta);
      return true;
    }
    if (this.phase === 'play') {
      if (intent.interact) this.use();
    } else this.flow(delta);
    // The key may have started the lift or a flight.
    if ((this.place as Place) === 'below') {
      if (this.phase === 'carry') this.fly();
      else this.move(delta, intent, yaw);
    }
    return true;
  }

  private ride(delta: number): void {
    const { player, start, origin, feet } = this;
    this.time += delta;
    const share = smoothstep(0, SETTLE, this.time);
    const metres = this.metresAt(this.time);
    const [x, y, z] = rideAt(metres);
    feet.x = lerp(start.x - origin.x, x, share);
    feet.z = lerp(start.z - origin.z, z, share);
    feet.y = y;
    if (this.time < SETTLE) feet.y = lerp(start.y - origin.y, y, share);
    player.velocity.x = player.velocity.y = player.velocity.z = 0;
    this.put();
    player.grounded = false;
    player.hoisted = true;
    if (!this.emerged && metres > EMERGE - 7) {
      this.emerged = true;
      // Over the lake, with the great roots around it
      this.wish = this.yawTo(
        -LANDING.x * 0.4,
        -LANDING.z * 0.4,
        LANDING.x * 0.75,
        LANDING.z * 0.75,
      );
    }
    if (this.time < RIDE) return;
    if (this.place === 'down') {
      this.place = 'below';
      this.events.arrive?.(true);
      return;
    }
    const { position } = player;
    this.place = 'above';
    player.teleport(position.x, position.y + 0.03, position.z);
    player.riding = false;
    this.keepSafe();
    this.events.arrive?.(false);
  }

  private yawTo(tx: number, tz: number, x = this.feet.x, z = this.feet.z): number {
    return Math.atan2(x - tx, z - tz);
  }

  /** Joy, the flight to the shore, and the next level. */
  private flow(delta: number): void {
    this.time += delta;
    if (this.phase === 'joy' && this.time >= JOY) {
      const a = Math.atan2(LANDING.z, LANDING.x) + 0.04;
      const to: Vec3 = [
        Math.cos(a) * 28,
        shoreAt(Math.cos(a) * 28, Math.sin(a) * 28),
        Math.sin(a) * 28,
      ];
      this.fly('home', to);
    } else if (this.phase === 'carry' && this.time >= FLIGHT) {
      const { kind } = this.flight!;
      this.flight = undefined;
      this.time = 0;
      this.air = this.rise = 0;
      if (kind === 'fetch' || this.over) {
        this.phase = 'play';
        this.held = kind === 'fetch';
        return;
      }
      if (this.again !== undefined && ++this.again >= ROOT_LEVELS.length) this.again = undefined;
      this.grow();
    } else if (this.phase === 'rise' && this.time >= RISE) {
      this.phase = 'play';
      this.paths.up = true;
    }
  }

  /** Begins a flight, or moves the player on it. */
  private fly(kind?: 'fetch' | 'home', to?: Vec3): void {
    const { feet, player } = this;
    if (kind && to) {
      this.flight = { from: [feet.x, feet.y, feet.z], to, kind };
      this.phase = 'carry';
      this.time = 0;
      this.drink = undefined;
      this.events.carry?.();
      this.wish = kind === 'home' ? this.yawTo(0, 0, to[0], to[2]) : this.yawTo(to[0], to[2]);
    }
    const { from, to: end } = this.flight!;
    const share = clamp(this.time / FLIGHT, 0, 1);
    const along = smoothstep(0.08, 0.96, share);
    // High enough for the arches
    const high = 6.2 * Math.sin(Math.PI * smoothstep(0, 1, share)) ** 0.8;
    feet.x = lerp(from[0], end[0], along);
    feet.y = lerp(from[1], end[1], along) + high;
    feet.z = lerp(from[2], end[2], along);
    player.velocity.x = player.velocity.y = player.velocity.z = 0;
    this.put();
    player.grounded = false;
    player.hoisted = true;
  }

  /** Moves the player to the place in `feet`. */
  private put(): void {
    const { player, origin, feet, expected } = this;
    const { position } = player;
    position.x = expected.x = origin.x + feet.x;
    position.y = expected.y = origin.y + feet.y;
    position.z = expected.z = origin.z + feet.z;
    this.surround(position.x, position.z);
    player.shift(0, 0, 0);
    player.riding = true;
  }

  private move(delta: number, intent: Intent, yaw: number): void {
    const { player, feet, paths } = this;
    const { velocity } = player;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const speed = intent.sprint ? pace.sprint : pace.speed;
    const grounded = this.air === 0;
    const rate = (grounded ? pace.groundAcceleration : pace.airAcceleration) * delta;
    const dx = (intent.moveX * cos - intent.moveZ * sin) * speed - velocity.x;
    const dz = (-intent.moveX * sin - intent.moveZ * cos) * speed - velocity.z;
    const share = Math.min(1, rate / (Math.hypot(dx, dz) || 1));
    velocity.x += dx * share;
    velocity.z += dz * share;

    const next = paths.walk(feet, velocity.x * delta, velocity.z * delta);
    const walked = Math.hypot(next.x - feet.x, next.z - feet.z);
    if (walked < Math.hypot(velocity.x, velocity.z) * delta * 0.9) {
      velocity.x = (next.x - feet.x) / delta;
      velocity.z = (next.z - feet.z) / delta;
    }
    feet.x = next.x;
    feet.z = next.z;

    const floor = paths.standAt(feet.x, feet.z);
    this.sinceJump = intent.jump ? 0 : this.sinceJump + delta;
    if (this.sinceJump < pace.buffer && this.air < pace.coyote && this.rise <= 0) {
      this.rise = pace.jump * 0.8;
      this.sinceJump = Infinity;
      this.air = pace.coyote;
      this.events.jump?.();
    }
    if (grounded && this.rise <= 0 && feet.y - floor < 0.7) feet.y = floor;
    else {
      const heavy = this.rise > 0 && !intent.jumpHeld ? 1.9 : 1;
      this.rise -= pace.gravity * heavy * delta;
      feet.y += this.rise * delta;
      this.air += delta;
    }
    if (feet.y <= floor && this.rise <= 0) {
      if (this.rise < -2) this.events.land?.(-this.rise);
      feet.y = floor;
      this.rise = this.air = 0;
    }
    velocity.y = this.rise;
    player.grounded = this.air === 0;
    const footing = paths.where(feet);
    if (player.grounded) {
      this.stride += walked;
      if (this.stride > 1.5 + Math.hypot(velocity.x, velocity.z) * 0.12) {
        this.stride = 0;
        this.events.step?.(footing.shore ? 'stone' : 'wood');
      }
    }
    if (this.phase === 'play') this.carryOn(footing);
    this.put();
  }

  /** The light goes with the player. A root counts when its other island is reached. */
  private carryOn({ island, way }: Footing): void {
    const { walk, paths } = this;
    if (walk.asleep || walk.solved) return;
    if (!this.held) {
      if (island === walk.at) this.held = true;
      return;
    }
    const one = paths.ground.ways[way];
    if (one?.kind === 'root') {
      const { s } = alongWay(one, this.feet);
      const share = clamp((s - ISLAND.r) / (one.length - 2 * ISLAND.r), 0, 1);
      this.drink = { way, share: one.a === walk.at ? share : 1 - share };
      return;
    }
    if (island >= 0 && island !== walk.at) {
      const root = paths.ground.ways.findIndex(
        ({ kind, a, b }) =>
          kind === 'root' && ((a === walk.at && b === island) || (b === walk.at && a === island)),
      );
      if (root >= 0) this.cross(root);
    }
    if (island >= 0) this.drink = undefined;
  }

  private cross(root: number): void {
    const { walk } = this;
    if (!walk.cross(root)) return;
    const { all } = this.strands;
    this.forget();
    this.events.cross?.(root, walk.way.length - 1, all);
    if (walk.solved) this.finish();
    else {
      if (walk.stuck) this.events.stuck?.();
      this.events.keep?.();
    }
  }

  private finish(): void {
    const { level } = this;
    const first = this.again === undefined;
    if (first) this.solved++;
    this.phase = 'joy';
    this.time = 0;
    this.held = false;
    this.forget();
    this.wish = this.clearView();
    this.events.solved?.(level, first);
    this.events.keep?.();
  }

  /** A direction that shows the lake, and none of the arches that begin right here. */
  private clearView(): number {
    const { paths, walk } = this;
    const middle = this.yawTo(0, 0);
    const near = paths.ground.ways.flatMap(({ a, b, ax, az, bx, bz, kind }) => {
      if (kind === 'jetty' || (a !== walk.at && b !== walk.at)) return [];
      return [a === walk.at ? this.yawTo(bx, bz) : this.yawTo(ax, az)];
    });
    const gap = (p: number, q: number): number =>
      Math.abs(Math.atan2(Math.sin(p - q), Math.cos(p - q)));
    let best = middle;
    let most = -Infinity;
    for (let turn = -0.9; turn <= 0.9; turn += 0.1) {
      const free = Math.min(0.75, ...near.map((yaw) => gap(yaw, middle + turn)));
      const worth = free - Math.abs(turn) * 0.25;
      if (worth > most) [most, best] = [worth, middle + turn];
    }
    return best;
  }

  /** Finds out what the key does here. */
  private watch(): void {
    const { feet, walk, paths, held } = this;
    this.say('');
    if (onPlate(feet)) {
      this.say('Ride up to the hall of the Lily', 'plate');
      return;
    }
    const { heading } = this.player;
    const [lookX, lookZ] = [-Math.sin(heading), -Math.cos(heading)];
    const facing = (x: number, z: number): number => {
      const [dx, dz] = [x - feet.x, z - feet.z];
      return (dx * lookX + dz * lookZ) / (Math.hypot(dx, dz) || 1);
    };
    const { island, shore } = paths.where(feet);
    if (shore) {
      const near = Math.hypot(feet.x - STONE.x, feet.z - STONE.z) < 2.6;
      if (near && this.over && facing(STONE.x, STONE.z) > 0.4) {
        this.say('Let the first roots rise from the lake once more', 'again');
        return;
      }
      if (walk.asleep || walk.solved) return;
      const jetty = paths.ground.ways.find(
        ({ kind, a, bx, bz }) =>
          kind === 'jetty' &&
          (a !== walk.at || !held) &&
          Math.hypot(bx - feet.x, bz - feet.z) < 2.6,
      );
      if (!jetty) return;
      if (!held) this.say('Let your light fetch you', 'fly');
      else this.say('Your light came from another island. It has to go back there first.');
      return;
    }
    if (island < 0 || walk.solved) return;
    if (walk.asleep) {
      this.say('Take the light here', 'light');
      return;
    }
    if (island !== walk.at) return;
    if (walk.stuck) {
      this.say('No root is open from here. Let the light go and begin again', 'light');
      return;
    }
    const spot = paths.ground.islands[island]!;
    const refused = paths.ground.ways.find((way) => {
      if (way.a !== island && way.b !== island) return false;
      if (this.isOpen(way)) return false;
      const from = way.a === island;
      const [dx, dz] = [
        ((from ? way.bx - way.ax : way.ax - way.bx) / way.length) * ISLAND.r,
        ((from ? way.bz - way.az : way.az - way.bz) / way.length) * ISLAND.r,
      ];
      const gap = Math.hypot(spot.x + dx - feet.x, spot.z + dz - feet.z);
      return gap < 0.75 && facing(spot.x + dx * 3, spot.z + dz * 3) > 0.75;
    });
    if (refused?.kind === 'root') this.say(this.reason(walk.refuses(refused.index)!));
    else this.say('Let the light go', 'light');
  }

  /** Why the light can't go somewhere, in one short sentence. */
  private reason(refusal: Refusal): string {
    const { walk } = this;
    if (refusal === 'spent') return 'This root has drunk its light already';
    if (refusal === 'against') return 'The arrows of this root come towards you';
    const last = walk.level.roots[walk.way.at(-1)!]!.color;
    return `After ${COLOURS[last]} the light needs a ${COLOURS[1 - last]} root`;
  }

  private use(): void {
    const { aim, walk, feet, paths } = this;
    if (aim === 'plate') this.depart('up');
    else if (aim === 'again') {
      this.again = 0;
      this.grow();
    } else if (aim === 'fly') {
      const { x, z } = paths.ground.islands[walk.at!]!;
      const far = Math.hypot(feet.x - x, feet.z - z);
      const [dx, dz] = [((feet.x - x) / far) * 1.1, ((feet.z - z) / far) * 1.1];
      this.fly('fetch', [x + dx, paths.standAt(x + dx, z + dz), z + dz]);
    } else if (aim === 'light') {
      const { island } = paths.where(feet);
      this.drink = undefined;
      this.forget();
      if (walk.asleep) {
        walk.begin(island);
        this.held = true;
        this.events.take?.(island);
      } else {
        walk.rest();
        this.held = false;
        this.events.rest?.();
      }
      this.events.keep?.();
    }
  }

  /** The roots of the current level rise from the lake. */
  private grow(): void {
    this.begin();
    this.phase = 'rise';
    this.time = 0;
    this.paths.up = false;
    this.events.rise?.(this.level);
  }

  save(): RootsSave {
    const { solved, walk, again } = this;
    if (again !== undefined || walk.asleep || walk.solved) return { solved, start: 0, way: [] };
    // The beginning follows from the way, because the light goes from island to island.
    return { solved, start: this.began, way: [...walk.way] };
  }

  /** Island at which the light has begun. */
  private get began(): number {
    const { walk } = this;
    let at = walk.at!;
    for (const root of walk.way.toReversed()) {
      const { a, b } = walk.level.roots[root]!;
      at = at === a ? b : a;
    }
    return at;
  }

  load(save: RootsSave): void {
    const { solved, start, way } = rootsState(save);
    this.solved = solved;
    this.again = undefined;
    this.phase = 'play';
    this.flight = undefined;
    this.begin();
    if (way.length > 0) this.walk.replay(start, way);
  }

  /** A new game. The engine puts the player somewhere else. */
  reset(): void {
    this.leave();
    this.load(NO_ROOTS);
    this.wanted = false;
  }
}
