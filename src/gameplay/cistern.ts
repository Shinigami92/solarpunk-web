import { CONFIG } from '../config.ts';
import type { Intent } from '../player/input.ts';
import type { Player } from '../player/player.ts';
import {
  BUD,
  DEPTH,
  hallOrigin,
  LIFT,
  LIFT_HEAD,
  STONE_SPOTS,
  WATER,
} from '../world/cistern/layout.ts';
import { Choir, STONES, type Touch } from '../world/cistern/stones.ts';
import { standAt, walk } from '../world/cistern/walk.ts';
import { clamp, lerp, smoothstep } from '../world/random.ts';
import type { Objective } from './guide.ts';
import { stoneStep } from './hints.ts';

export type HallSurface = 'stone' | 'water';

export interface CisternEvents {
  /** The lift leaves. */
  lift(down: boolean): void;
  /** The player steps out of the lift for the first time or returns to the city. */
  arrive(down: boolean): void;
  /** `dark` are the stones that have lost their last light by this touch. */
  touch(stone: number, result: Touch, dark: readonly number[]): void;
  /** All stones fall silent. */
  hush(): void;
  solved(): void;
  step(surface: HallSurface): void;
  splash(): void;
  jump(): void;
  land(speed: number): void;
}

/** Everything about the cistern that a save has to remember. */
export interface CisternSave {
  solved: boolean;
  /** See `Choir.save`. Empty at the start. */
  stones: number[];
}

/** Seconds of the ride, and of the first part, in which the player steps to the middle. */
const RIDE = 13;
const SETTLE = 0.9;
/** Distance from which the lift can be called, and the size of its cabin. */
const CALL = 3;
const CABIN = 0.86;
/** Distance to the middle of a stone. From further away than `NEAR` one has to look right at it. */
const TOUCH = 3;
const NEAR = 2;
const { walk: pace } = CONFIG;

type Place = 'above' | 'down' | 'below' | 'up';

/** The corner of the screen shows a heading and four lines of about 45 letters, and cuts the rest. */
const GOAL = {
  title: 'The singing stones',
  text: 'Six stones, one closed bud. It opens when all six glow at once.',
};
/** Goal and rules stay in view from the first touch until the end. */
const RULES = {
  title: 'All six must glow at once',
  text: 'Each touch costs all others one gold band. Only stones joined to it by a channel answer next.',
};
/** One more sentence of help. The first number is how many touches it takes until it appears. */
const HINTS: readonly (readonly [number, string])[] = [
  [15, 'A stone may sing more than once.'],
  [25, 'Tall stones glow long, so they can begin. Small ones must wait.'],
  [35, 'Think backwards. White lasts for two touches only, so it comes near the end.'],
  [45, 'But white is the only bridge too. You will need it three times.'],
  [60, 'Begin with blue, green, white, rose. Then go back over white and green to violet.'],
  [90, 'Blue, green, white, rose, white, green, violet, green, white, turquoise.'],
];

/** So many of them only help to think. */
const THOUGHTS = 4;
const waited = (tries: number): number => HINTS.filter(([from]) => tries >= from).length;

const ORDINARY = { x: 0, y: 0, z: 0 };

/**
 * The hall below the water channel: its lift, its floor and its riddle. The player really is 45
 * metres below the city, but no physics are involved. So canals, falling out of the world and
 * wings are no topic down there.
 */
export class Cistern {
  readonly choir = new Choir();
  place: Place = 'above';
  prompt = '';
  /** Whether a press of the key does something about it. */
  usable = false;
  /** True once the hall is built. The lift waits for that. */
  ready = false;
  /** True when somebody may want to go down soon. */
  wanted = false;
  /** Seconds since the ride began. */
  time = 0;
  /** Seconds by which the picture is behind the last step, so that the lift moves as softly as the eyes. */
  behind = 0;
  /** Height of the city at the water channel. */
  readonly ground: number;
  readonly origin: { x: number; y: number; z: number };
  private readonly player: Player;
  private readonly surround: (x: number, z: number) => void;
  private readonly opened: () => boolean;
  private readonly events: Partial<CisternEvents>;
  private readonly start = { ...ORDINARY };
  /** Where this class has put the player. Somewhere else means that they were taken away. */
  private readonly expected = { ...ORDINARY };
  /** Place of the feet in the frame of the hall. */
  readonly feet = { ...ORDINARY };
  private rise = 0;
  private air = 0;
  private stride = 0;
  private sinceJump = Infinity;
  private aim: number | 'bud' | 'lift' | undefined;
  /** Thoughts that the player has asked for, and the next step in words until a stone sings. */
  private asked = 0;
  private nextStep = '';

  constructor(
    ground: number,
    player: Player,
    /** True once the water channel runs. */
    opened: () => boolean,
    surround: (x: number, z: number) => void,
    events: Partial<CisternEvents> = {},
  ) {
    this.ground = ground;
    this.origin = hallOrigin(ground);
    this.player = player;
    this.opened = opened;
    this.surround = surround;
    this.events = events;
  }

  /** True while the player is in the lift or in the hall. */
  get inside(): boolean {
    return this.place !== 'above';
  }

  /** Height of the lift above the paving of the hall. */
  get lift(): number {
    if (this.place === 'above') return DEPTH;
    return this.place === 'below' ? 0 : this.heightAt(this.time - this.behind);
  }

  private get height(): number {
    return this.heightAt(this.time);
  }

  private heightAt(time: number): number {
    const share = clamp((time - SETTLE) / (RIDE - SETTLE), 0, 1);
    // Soft at both ends, but fast in between
    const eased = lerp(share, smoothstep(0, 1, share), 0.8);
    return DEPTH * (this.place === 'up' ? eased : 1 - eased);
  }

  /** The singing stone in the world. */
  placeOf(stone: number): { x: number; y: number; z: number } {
    const { origin } = this;
    const { x, z } = STONE_SPOTS[stone]!;
    return { x: origin.x + x, y: origin.y + 1.5, z: origin.z + z };
  }

  /** 0 when all is dark, 1 for the normal picture. The city fades out before the ground comes. */
  get exposure(): number {
    if (this.place !== 'down' && this.place !== 'up') return 1;
    const below = DEPTH - this.height;
    return this.deep ? smoothstep(1.6, 3.6, below) : 1 - smoothstep(0.35, 1.5, below);
  }

  /** True while the hall is shown instead of the city. */
  get deep(): boolean {
    return this.place === 'below' || (this.inside && DEPTH - this.height > 1.55);
  }

  /** Advice for the corner of the screen. */
  get objective(): Objective | undefined {
    if (this.place !== 'below') return undefined;
    if (this.choir.solved)
      return {
        title: 'The hall sings',
        text: 'The old lift takes you back up whenever you like.',
        stays: false,
      };
    const { tries, silent } = this.choir;
    // Stones that still ring from an earlier visit need their rules too.
    if (tries === 0 && silent) return { ...GOAL, stays: true };
    if (this.nextStep)
      return { title: 'The next step', text: this.nextStep, stays: true, help: true };
    const hint = HINTS[Math.max(this.asked, waited(tries)) - 1]?.[1];
    const text = hint ? `${RULES.text} ${hint}` : RULES.text;
    return { ...RULES, text, stays: true, help: true };
  }

  /** The player asks for help: first the thoughts one after another, then the very next step. */
  help(): void {
    const { choir } = this;
    if (this.place !== 'below' || choir.solved) return;
    const known = Math.max(this.asked, waited(choir.tries));
    // The last thoughts give away the whole way, so they are only for those who have tried a lot.
    if (known < THOUGHTS) this.asked = known + 1;
    else this.nextStep = stoneStep(choir);
  }

  private say(prompt: string, usable = false): void {
    this.prompt = prompt;
    this.usable = usable;
  }

  /** Call once per frame. */
  update(): void {
    const { player, place } = this;
    const { x, y, z } = player.position;
    if (place === 'above') {
      this.look(x, y, z);
      return;
    }
    if (Math.hypot(x - this.expected.x, y - this.expected.y, z - this.expected.z) > 0.8) {
      // A journey with the map ends the visit.
      this.leave();
      return;
    }
    if (place === 'below') {
      this.search();
      return;
    }
    this.say('');
  }

  /** Text at the lift in the city. */
  private look(x: number, y: number, z: number): void {
    this.say('');
    const { origin } = this;
    const far = Math.hypot(x - LIFT_HEAD.x, z - LIFT_HEAD.z);
    this.wanted = this.opened() && far < 60;
    if (far > CALL || Math.abs(y - origin.y - DEPTH) > 1.2) return;
    if (this.player.mode !== 'walk') return;
    if (!this.opened())
      this.say('An old lift that runs on water. The channel has to flow again first.');
    else if (!this.ready) this.say('Something hums far below. The lift is waking up.');
    else if (far > CABIN + 0.4 && x < LIFT_HEAD.x + 0.9) this.say('The door is on the other side');
    else this.say('Take the lift down into the dark', true);
  }

  private leave(): void {
    this.place = 'above';
    this.say('');
    this.player.riding = false;
  }

  /** Goes on up here after a break, however deep the player was. */
  private keepSafe(): void {
    const { origin, player } = this;
    Object.assign(player.safe, {
      x: LIFT_HEAD.x + 1.9,
      y: origin.y + DEPTH + 0.05,
      z: LIFT_HEAD.z,
    });
  }

  private begin(place: 'down' | 'up'): void {
    this.place = place;
    this.time = 0;
    this.rise = 0;
    Object.assign(this.start, this.player.position);
    Object.assign(this.expected, this.player.position);
    this.keepSafe();
    this.say('');
    this.events.lift?.(place === 'down');
  }

  /** Puts the player into the hall at once, for tests and pictures. */
  visit(x: number = LIFT.x, z: number = LIFT.z): void {
    this.place = 'below';
    this.rise = this.air = 0;
    Object.assign(this.feet, { x, y: standAt(x, z), z });
    this.settle();
    Object.assign(this.player.previous, this.player.position);
    this.keepSafe();
  }

  /** One step of the simulation. True while the player is in the lift or in the hall. */
  step(delta: number, intent: Intent, yaw: number): boolean {
    if (this.place === 'above') {
      if (!intent.interact || !this.usable) return false;
      this.begin('down');
    }
    const { player } = this;
    player.heading = yaw;
    player.lean = 0;
    if (this.place === 'below') {
      if (intent.interact) this.use();
      if (this.place === 'below') this.move(delta, intent, yaw);
      return true;
    }
    this.carry(delta);
    return true;
  }

  private carry(delta: number): void {
    const { player, start, origin, feet } = this;
    this.time += delta;
    const share = smoothstep(0, SETTLE, this.time);
    feet.x = lerp(start.x - origin.x, LIFT.x, share);
    feet.z = lerp(start.z - origin.z, LIFT.z, share);
    // Whoever calls it in the middle of a jump comes down first.
    feet.y = lerp(start.y - origin.y, this.height, share);
    player.velocity.x = player.velocity.y = player.velocity.z = 0;
    this.settle();
    player.grounded = false;
    player.hoisted = true;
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

  /** Moves the player to the place in `feet`. */
  private settle(): void {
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
    const { player, feet } = this;
    const { velocity } = player;
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const wet = clamp((WATER - feet.y) / 0.36, 0, 1);
    const speed = (intent.sprint ? pace.sprint : pace.speed) * (1 - 0.4 * wet);
    const grounded = this.air === 0;
    const rate = (grounded ? pace.groundAcceleration : pace.airAcceleration) * delta;
    const dx = (intent.moveX * cos - intent.moveZ * sin) * speed - velocity.x;
    const dz = (-intent.moveX * sin - intent.moveZ * cos) * speed - velocity.z;
    const share = Math.min(1, rate / (Math.hypot(dx, dz) || 1));
    velocity.x += dx * share;
    velocity.z += dz * share;

    const next = walk(feet, velocity.x * delta, velocity.z * delta);
    const walked = Math.hypot(next.x - feet.x, next.z - feet.z);
    if (walked < Math.hypot(velocity.x, velocity.z) * delta * 0.9) {
      velocity.x = (next.x - feet.x) / delta;
      velocity.z = (next.z - feet.z) / delta;
    }
    feet.x = next.x;
    feet.z = next.z;

    const floor = standAt(feet.x, feet.z);
    this.sinceJump = intent.jump ? 0 : this.sinceJump + delta;
    if (this.sinceJump < pace.buffer && this.air < pace.coyote && this.rise <= 0) {
      this.rise = pace.jump * 0.86;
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
      if (this.rise < -2) {
        this.events.land?.(-this.rise);
        if (floor < WATER) this.events.splash?.();
      }
      feet.y = floor;
      this.rise = this.air = 0;
    }
    velocity.y = this.rise;
    player.grounded = this.air === 0;
    if (player.grounded) {
      this.stride += walked;
      if (this.stride > 1.5 + Math.hypot(velocity.x, velocity.z) * 0.12) {
        this.stride = 0;
        this.events.step?.(feet.y < WATER ? 'water' : 'stone');
      }
    }
    this.settle();
  }

  /** Finds what the player looks at. */
  private search(): void {
    const { feet, choir } = this;
    const { heading } = this.player;
    const lookX = -Math.sin(heading);
    const lookZ = -Math.cos(heading);
    this.aim = undefined;
    let best = 0.45;
    const offer = (aim: number | 'bud', x: number, z: number, reach: number): void => {
      const dx = x - feet.x;
      const dz = z - feet.z;
      const d = Math.hypot(dx, dz);
      if (d > reach) return;
      const facing = (dx * lookX + dz * lookZ) / (d || 1);
      const score = facing - d * 0.05;
      if (score < best || (d > NEAR && facing < 0.8)) return;
      best = score;
      this.aim = aim;
    };
    if (!choir.solved) {
      STONE_SPOTS.forEach(({ x, z }, i) => offer(i, x, z, TOUCH));
      if (!choir.silent) offer('bud', 0, 0, BUD + 1.3);
    }
    if (Math.hypot(feet.x - LIFT.x, feet.z - LIFT.z) < CABIN) this.aim = 'lift';
    const { aim } = this;
    if (aim === 'lift') this.say('Ride up to the city', true);
    else if (aim === 'bud') this.say('Touch the bud and let all stones fall silent', true);
    else if (aim !== undefined) {
      const { name } = STONES[aim]!;
      const { last } = choir;
      if (choir.answers(aim)) this.say(`Touch the ${name} stone`, true);
      else if (last === aim)
        this.say(`The ${name} stone can sing again after one of its neighbours`);
      else this.say(`The ${name} stone does not hear the ${STONES[last!]!.name} one`);
    } else this.say('');
  }

  private use(): void {
    const { aim, choir } = this;
    if (aim === undefined) return;
    if (aim === 'lift') {
      this.begin('up');
      return;
    }
    if (aim === 'bud') {
      choir.hush();
      this.nextStep = '';
      this.events.hush?.();
      return;
    }
    const before = [...choir.left];
    const result = choir.touch(aim);
    if (result === 'sings') this.nextStep = '';
    const dark = before.flatMap((left, i) => (left > 0 && choir.left[i] === 0 ? [i] : []));
    this.events.touch?.(aim, result, dark);
    if (choir.solved) this.events.solved?.();
  }

  save(): CisternSave {
    return { solved: this.choir.solved, stones: this.choir.silent ? [] : this.choir.save() };
  }

  load({ solved, stones }: CisternSave): void {
    this.choir.reset();
    if (solved) this.choir.finish();
    else this.choir.load(stones);
  }

  /** A new game. The engine puts the player somewhere else. */
  reset(): void {
    this.choir.reset();
    this.asked = 0;
    this.nextStep = '';
    this.leave();
    this.wanted = false;
  }
}
