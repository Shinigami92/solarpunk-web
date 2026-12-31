import { CONFIG } from '../config.ts';
import type { Intent } from '../player/input.ts';
import type { Player } from '../player/player.ts';
import { SECTIONS, sectionPose, type SectionPose } from '../world/life/tram.ts';
import {
  BERTH,
  CABIN,
  climbAt,
  CLIMBER,
  DECK,
  ELEVATOR,
  ISLAND,
  LINE,
  PIER,
  RIDE,
  SKY,
  SKY_HIGH,
} from '../world/harbour/layout.ts';
import { SeaLine, planSeaStations } from '../world/harbour/line.ts';
import { FOLK, SEATS, type Person, type Seat } from '../world/harbour/folk.ts';
import { islandGround, skyGround } from '../world/harbour/grounds.ts';
import { cabinGround, walkOn, type Ground } from '../world/harbour/walk.ts';
import { clamp, lerp, smoothstep } from '../world/random.ts';
import type { Objective } from './guide.ts';
import { DEAD_LINE, Ride } from './ride.ts';

/** Everything about the journey that a save has to remember. */
export interface ElevatorSave {
  /** The player has been in the garden at the end of the tether. */
  seen: boolean;
  /** The last seed is in the ground. */
  planted: boolean;
}

export interface HarbourEvents {
  /** Sounds of the train at the sea line. */
  train(event: 'open' | 'close' | 'depart' | 'arrive', inside: boolean): void;
  /** The climber leaves. */
  climb(up: boolean): void;
  /** It comes out of the clouds on its way up. */
  clear(): void;
  /** The player comes to a new place. `first` is true for the first time in this game. */
  arrive(place: 'island' | 'sky' | 'pier', first: boolean): void;
  planted(): void;
  /** Lights shine all around the earth, some time after the last seed was planted. */
  answered(): void;
  say(name: string, text: string): void;
  /** Somebody tries to reach the elevator on their own. */
  far(): void;
  step(surface: 'stone' | 'wood' | 'grass' | 'metal'): void;
  jump(): void;
  /** The player is somewhere else at once, so the camera must not travel there. */
  leap(): void;
  land(speed: number): void;
}

export type HarbourPlace = 'city' | 'line' | 'island' | 'climber' | 'sky';

/** Seconds until the picture is black, and until it is back. */
const FADE = { out: 0.45, back: 0.9 } as const;
/** Seconds of the ride after which it can be skipped. */
const PATIENCE = 5;
/** How much lower the eyes are on a bench. */
const LOWER = 0.55;
/** Seconds from planting the last seed until lights shine all around the earth. */
const ANSWER = 17;
/** Seconds between two pieces of advice for swimmers. */
const ADVICE = 75;
/** From here on somebody is on the way to the open sea. */
const OPEN_SEA = 1052;
const HOME = 'The sea line takes you home. Walk in through an open door.';
const { walk: pace } = CONFIG;

const ORDINARY = { x: 0, y: 0, z: 0 };

/** What the player looks at. */
type Aim =
  | { kind: 'seat'; seat: Seat }
  | { kind: 'person'; person: Person }
  | { kind: 'bed' }
  | { kind: 'climber' };
const BED: Aim = { kind: 'bed' };
const DOOR: Aim = { kind: 'climber' };

/** The train of the sea line as a place to be in. It uses the same rules as the trams of the city. */
class SeaRide extends Ride {
  /** What the player reads at the pier while the line sleeps. */
  sleeps = '';

  override update(delta: number, powered: boolean): number {
    const turn = super.update(delta, powered);
    if (this.prompt === DEAD_LINE) this.prompt = this.sleeps;
    return turn;
  }
}

/**
 * The way to the space elevator: the sea line, the island at the foot of the tether, the climber
 * and the garden at its end. The player really is out there, but no physics are involved. So the
 * end of the world, swimming and falling are no topics on the way.
 */
export class Harbour {
  readonly line = new SeaLine();
  readonly stations = planSeaStations(this.line.tracks[0]!);
  readonly ride: SeaRide;
  place: HarbourPlace = 'city';
  /** Seconds of the ride with the climber, from the island at 0 to the garden at `RIDE.up`. */
  time = 0;
  /** 1 on the way up and -1 on the way down. */
  way = 1;
  prompt = '';
  usable = false;
  /** False while the island is not there yet. Nobody can skip the crossing then. */
  built = true;
  /** True once the garden in the sky is built. The climber waits for that. */
  ready = false;
  /** The pier is close, so the models of the sea line are needed. */
  wanted = false;
  save: ElevatorSave = { seen: false, planted: false };
  /** Place of the feet in the frame of the island, the climber or the garden. */
  readonly feet = { ...ORDINARY };
  /** The three parts of the train, which nobody walks through. */
  readonly bodies: {
    kind: string;
    x: number;
    y: number;
    z: number;
    angle: number;
    length: number;
    width: number;
    speed: number;
  }[] = Array.from({ length: SECTIONS }, () => ({
    kind: 'tram',
    x: LINE.x,
    y: LINE.y,
    z: 0,
    angle: 0,
    length: 9.2,
    width: 2.5,
    speed: 0,
  }));
  private readonly player: Player;
  private readonly surround: (x: number, z: number) => void;
  private readonly sites: () => { awake: number; finale: boolean };
  private readonly events: Partial<HarbourEvents>;
  /** Where this class has put the player. Somewhere else means that they were taken away. */
  private readonly expected = { ...ORDINARY };
  private readonly pose: SectionPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  private rise = 0;
  private air = 0;
  private stride = 0;
  private sinceJump = Infinity;
  private seat: Seat | undefined;
  private sitting = 0;
  private aim: Aim | undefined;
  private leap: (() => void) | undefined;
  private fade = 1;
  private sinceAdvice = ADVICE;
  private visited = false;
  /** The train has brought the player here, who is still inside. */
  private brought = false;
  private talks = 0;

  constructor(
    player: Player,
    /** How many of the five sites run, and whether the finale is over. */
    sites: () => { awake: number; finale: boolean },
    surround: (x: number, z: number) => void,
    events: Partial<HarbourEvents> = {},
  ) {
    this.player = player;
    this.sites = sites;
    this.surround = surround;
    this.events = events;
    this.ride = new SeaRide(this.line.sim, this.stations, player, surround, {
      tram: (event, _, inside) => this.hear(event, inside),
      footstep: () => events.step?.('wood'),
    });
    this.line.rest(0);
    this.follow();
  }

  /** True while the journey moves the player, so that nothing else may. */
  get inside(): boolean {
    return this.place !== 'city';
  }

  /** True while the sky is shown instead of the city and the sea. */
  get above(): boolean {
    return this.place === 'sky' || (this.place === 'climber' && this.time >= RIDE.clouds);
  }

  /** True on the island and beyond, where neither streets nor their sounds are near. */
  get away(): boolean {
    return this.inside && this.place !== 'line';
  }

  /** Height of the climber above the stage of the island, or nothing once it is in the sky. */
  get lift(): number {
    if (this.place === 'climber') return climbAt(Math.min(this.time, RIDE.clouds));
    return this.place === 'sky' ? climbAt(RIDE.clouds) : 0;
  }

  /** 0 when all is dark, 1 for the normal picture. */
  get exposure(): number {
    return smoothstep(0, 1, this.fade);
  }

  /** How much of the picture the clouds around the climber hide, from 0 to 1. */
  get mist(): number {
    if (this.place !== 'climber') return 0;
    const since = this.time - RIDE.clouds;
    return since < 0 ? smoothstep(-4.2, -0.5, since) : 1 - smoothstep(0.7, 5, since);
  }

  /** Numbers for the wind, the motor and the music of the journey, see `JourneySound`. */
  readonly sound = { island: 0, rush: 0, climb: 0, air: 1, high: 0, planted: false };

  private listen(): void {
    const { sound, place, time, line } = this;
    const climbing = place === 'climber';
    const left = climbing ? Math.min(time, RIDE.up - time) : 0;
    sound.island = place === 'island' ? 1 : 0;
    sound.rush = place === 'line' ? line.rush : 0;
    sound.climb = smoothstep(0, 5, left);
    sound.air = climbing ? smoothstep(RIDE.clouds + 16, RIDE.clouds - 4, time) : 1;
    sound.high =
      place === 'sky' ? 1 : climbing ? smoothstep(RIDE.clouds, RIDE.clouds + 12, time) : 0;
    sound.planted = this.save.planted;
  }

  /** Floor below a camera that flies around the player, in the world. */
  floor(x: number, z: number): number {
    const [px, pz] = [x - ELEVATOR.x, z - ELEVATOR.z];
    if (this.place === 'island') return Math.max(0, islandGround.floorAt(px, pz) ?? 0);
    // Below the garden there is a lot of room.
    return this.above ? SKY_HIGH + (skyGround.floorAt(px, pz) ?? -40) : 0;
  }

  /** Where the golden mark points, in the world. */
  get goal(): { x: number; y: number; z: number } | undefined {
    // Out of the open door of the train, for whoever has arrived.
    if (this.brought && this.ride.inside && this.line.tram.at > 1000)
      return { x: ELEVATOR.x + BERTH.x + 4, y: DECK, z: this.bodies[1]!.z };
    // Whoever comes down after planting the last seed is on the way home.
    if (this.place === 'island' && this.save.planted && this.way < 0)
      return { x: ELEVATOR.x + BERTH.x, y: DECK, z: this.bodies[1]!.z };
    if (this.place === 'island')
      return { x: ELEVATOR.x, y: ISLAND.stageHigh + 1, z: ELEVATOR.z + CLIMBER.z };
    if (this.place === 'sky' && !this.save.planted) {
      const { x, z } = SKY.bed;
      return { x: ELEVATOR.x + x, y: SKY_HIGH - 1, z: ELEVATOR.z + z };
    }
    return undefined;
  }

  /** Advice for the corner of the screen. */
  get objective(): Objective | undefined {
    if (this.place === 'line' && this.line.runs)
      return this.line.tram.direction > 0
        ? { title: 'The sea line', text: 'Look back once. The city has never been so small.' }
        : { title: 'Homewards', text: 'Somewhere in front of you, the lamps are on.' };
    if (this.place === 'island' && !this.save.planted)
      return {
        title: 'The foot of the tether',
        text: 'All ways lead to the middle. The climber stands there, with its door to the city.',
      };
    if (this.place !== 'sky') return undefined;
    return this.save.planted
      ? {
          title: 'They answer',
          text: 'Stay as long as you like. The climber takes you home whenever you want.',
        }
      : {
          title: 'The garden at the end of the tether',
          text: 'One bed is still empty. It lies at the lookout, where the evening never ends.',
          stays: true,
        };
  }

  /** After the finale, until the player has been up there, the city talks about the sea line. */
  get invitation(): (Objective & { place: { x: number; y: number; z: number } }) | undefined {
    if (this.inside || this.save.seen || !this.sites().finale) return undefined;
    return {
      title: 'A light at sea',
      text: 'The space elevator is awake, and the sea line runs again. It starts at the Southern Pier, at the beach in the south.',
      place: { x: PIER.x, y: DECK, z: PIER.z },
    };
  }

  private say(prompt: string, usable = false): void {
    this.prompt = prompt;
    this.usable = usable;
  }

  private hear(event: 'open' | 'close' | 'depart' | 'arrive', inside: boolean): void {
    this.events.train?.(event, inside);
    if (event !== 'open') this.brought = inside && event === 'arrive';
    if (!inside || event !== 'arrive') return;
    if (this.line.tram.at > 1000) {
      this.events.arrive?.('island', !this.visited && !this.save.seen);
      this.visited = true;
    } else this.events.arrive?.('pier', false);
  }

  private follow(): void {
    this.bodies.forEach((body, i) => {
      const { x, y, z } = sectionPose(this.line.tram, i, this.pose);
      Object.assign(body, { x, y, z, speed: this.line.tram.speed });
    });
  }

  /** Whoever stops playing on the way goes on at the pier. */
  private keepSafe(): void {
    Object.assign(this.player.safe, { x: PIER.x, y: DECK + 0.05, z: PIER.z });
  }

  /** Call once per frame. Returns how far the player was turned by the train. */
  update(delta: number): number {
    if (this.answersIn > 0 && (this.answersIn -= delta) <= 0) this.events.answered?.();
    const { player, line, ride } = this;
    const { x, y, z } = player.position;
    const { awake, finale } = this.sites();
    line.awake = finale;
    const end = line.tram.at < line.tracks[0]!.length / 2 ? PIER.z : ELEVATOR.z + BERTH.z;
    line.near = Math.hypot(x - LINE.x, z - end);
    if (this.leap) {
      this.fade -= delta / FADE.out;
      if (this.fade <= 0) {
        this.fade = 0;
        this.leap();
        this.leap = undefined;
      }
    } else this.fade = Math.min(1, this.fade + delta / FADE.back);
    line.update(delta);
    this.follow();
    this.listen();
    if (this.place === 'city' || this.place === 'line') {
      ride.sleeps =
        awake < 5
          ? `The sea line sleeps until all five sites are awake. ${awake} of 5 run.`
          : 'The sea line wakes up. Give it a moment.';
      const turn = ride.update(delta, finale);
      this.place = ride.inside ? 'line' : this.place === 'line' ? this.landed() : 'city';
      if (!ride.inside) this.brought = false;
      // Nothing gets dark for somebody whom the map has taken away in the middle of it.
      if (this.place === 'city') this.leap = undefined;
      this.usable = ride.usable;
      this.prompt = ride.prompt;
      if (this.place === 'line') {
        this.keepSafe();
        this.tell();
      } else if (this.place === 'city') this.look(delta, x, y, z);
      return turn;
    }
    if (Math.hypot(x - this.expected.x, y - this.expected.y, z - this.expected.z) > 1.2) {
      // A journey with the map ends the visit.
      this.leave();
      return 0;
    }
    if (this.place === 'climber') this.climb(delta);
    else this.search();
    return 0;
  }

  /** Where somebody is who has just got off the train or was taken away from it. */
  private landed(): HarbourPlace {
    return this.player.position.z > 4000 ? 'island' : 'city';
  }

  /** Text during the crossing. */
  private tell(): void {
    const { line, ride } = this;
    if (!line.runs) {
      const stop = line.tram.at > 1000 ? 'Space Elevator' : 'Southern Pier';
      if (ride.usable) return;
      if (this.brought) this.say(`${stop}. Walk out through the open doors.`);
      else this.say('The doors close in a moment. Sit down, or stand at the front.');
      return;
    }
    if (ride.usable) return;
    const skips = this.built && line.tram.speed > 60;
    this.say(skips ? 'Arrive at once' : '', skips);
  }

  /** What happens near the pier and far out on the sea while the player is in the city. */
  private look(delta: number, x: number, y: number, z: number): void {
    const { line, player } = this;
    this.wanted = z > 780 && Math.abs(x - LINE.x) < 420;
    // The train always waits at the side of the player.
    if ((line.runs || line.tram.at > 1000) && line.near > 400) line.rest(0);
    this.sinceAdvice += delta;
    const alone = player.mode === 'swim' || player.mode === 'glide';
    if (!alone || z < OPEN_SEA || y > 160 || this.sinceAdvice < ADVICE) return;
    this.sinceAdvice = 0;
    this.events.far?.();
  }

  private leave(): void {
    this.place = 'city';
    this.leap = undefined;
    this.seat = undefined;
    this.sitting = 0;
    this.say('');
    this.player.riding = false;
    if (this.line.tram.at > 1000) this.line.rest(0);
  }

  /** Puts the player to one place of the journey at once, for tests and pictures. */
  visit(place: Exclude<HarbourPlace, 'city'>, x = 0, z = 0): void {
    const { player } = this;
    this.leap = undefined;
    this.fade = 1;
    this.seat = undefined;
    this.sitting = this.rise = this.air = 0;
    if (place === 'line') return;
    this.line.rest(1);
    this.place = place;
    if (place === 'climber') {
      this.time = 0;
      this.way = 1;
    }
    const ground = this.ground();
    Object.assign(this.feet, { x, z, y: ground.floorAt(x, z) ?? 0 });
    this.settle();
    Object.assign(player.previous, player.position);
    this.keepSafe();
    this.events.leap?.();
  }

  /** One step of the simulation. True while the player is on the journey. */
  step(delta: number, intent: Intent, yaw: number): boolean {
    const { ride, line, player } = this;
    if (this.leap) return this.inside;
    if (this.place === 'city' || this.place === 'line') {
      const skips = intent.interact && this.place === 'line' && this.usable && !ride.usable;
      if (skips) this.after(() => line.skip());
      if (!ride.step(delta, intent, yaw)) return false;
      if (ride.inside) {
        this.place = 'line';
        this.way = 1;
        return true;
      }
      if (player.position.z < 4000) return true;
    }
    if (this.place === 'line') {
      // Out of the train and onto the quay
      this.place = 'island';
      this.feet.x = player.position.x - ELEVATOR.x;
      this.feet.z = player.position.z - ELEVATOR.z;
      this.feet.y = DECK;
      this.rise = this.air = 0;
      this.settle();
      return true;
    }
    if (this.place === 'island' && this.enterTrain(delta, intent, yaw)) return true;
    player.heading = yaw;
    player.lean = 0;
    if (intent.interact) this.use();
    if (this.seat && (Math.hypot(intent.moveX, intent.moveZ) > 0.4 || intent.jump))
      this.seat = undefined;
    this.sitting = clamp(this.sitting + (this.seat ? 2.4 : -3) * delta, 0, 1);
    this.move(delta, intent, yaw);
    return true;
  }

  /** Walks into the train through one of its doors. */
  private enterTrain(delta: number, intent: Intent, yaw: number): boolean {
    if (this.feet.x > BERTH.x + 2.4) return false;
    if (!this.ride.step(delta, intent, yaw)) return false;
    this.place = 'line';
    return true;
  }

  /** Fades to black, changes something and fades back. */
  private after(leap: () => void): void {
    this.leap ??= leap;
  }

  private ground(): Ground {
    if (this.place === 'climber') return cabinGround;
    return this.place === 'sky' ? skyGround : islandGround;
  }

  /** From the frame of the feet to the world. */
  private settle(): void {
    const { player, feet, expected, seat } = this;
    const { position } = player;
    const eased = smoothstep(0, 1, this.sitting);
    const last = seat ?? this.last;
    const x = last ? lerp(feet.x, last.x, eased) : feet.x;
    const z = last ? lerp(feet.z, last.z, eased) : feet.z;
    const [ox, oy, oz] = this.frame();
    position.x = expected.x = ox + x;
    position.y = expected.y = oy + feet.y - LOWER * eased;
    position.z = expected.z = oz + z;
    this.surround(position.x, position.z);
    player.shift(0, 0, 0);
    player.riding = true;
  }

  private last: Seat | undefined;
  /** Seconds until the lights have run around the earth. */
  private answersIn = 0;

  private frame(): readonly [number, number, number] {
    if (this.place !== 'climber')
      return [ELEVATOR.x, this.place === 'sky' ? SKY_HIGH : 0, ELEVATOR.z];
    const y = this.above ? SKY_HIGH + 0.1 : ISLAND.stageHigh + 0.1 + this.lift;
    return [ELEVATOR.x + CLIMBER.x, y, ELEVATOR.z + CLIMBER.z];
  }

  private begin(way: 1 | -1): void {
    const { feet } = this;
    this.place = 'climber';
    this.way = way;
    this.time = way > 0 ? 0 : RIDE.up;
    feet.x -= CLIMBER.x;
    feet.z -= CLIMBER.z;
    // Whoever is in the air comes down inside.
    feet.y = Math.max(0, feet.y - (way > 0 ? ISLAND.stageHigh : 0) - 0.1);
    this.seat = this.last = undefined;
    this.say('');
    this.settle();
    this.events.climb?.(way > 0);
  }

  private climb(delta: number): void {
    const before = this.above;
    const speed = this.way > 0 ? 1 : -RIDE.up / RIDE.down;
    this.time = clamp(this.time + delta * speed, 0, RIDE.up);
    if (this.above === before) {
      // Both places of the last steps move, so that the camera glides between them as always.
      const { player, expected, feet } = this;
      player.shift(0, this.frame()[1] + feet.y - player.position.y, 0);
      expected.y = player.position.y;
    } else {
      this.settle();
      Object.assign(this.player.previous, this.player.position);
      this.events.leap?.();
      if (this.way > 0) this.events.clear?.();
    }
    const ridden = this.way > 0 ? this.time : (RIDE.up - this.time) / Math.abs(speed);
    const rest = this.way > 0 ? RIDE.up - this.time : this.time;
    const skips = ridden > PATIENCE && rest > 9;
    this.say(skips ? 'Arrive at once' : '', skips);
    if (this.time > 0 && this.time < RIDE.up) return;
    const { feet } = this;
    feet.x += CLIMBER.x;
    feet.z += CLIMBER.z;
    const up = this.way > 0;
    this.place = up ? 'sky' : 'island';
    feet.y += (up ? 0 : ISLAND.stageHigh) + 0.1;
    this.settle();
    if (up) {
      const first = !this.save.seen;
      this.save = { ...this.save, seen: true };
      this.events.arrive?.('sky', first);
    } else this.events.arrive?.('island', false);
  }

  private move(delta: number, intent: Intent, yaw: number): void {
    const { player, feet } = this;
    const { velocity } = player;
    if (this.sitting > 0.02) {
      velocity.x = velocity.y = velocity.z = 0;
      player.grounded = true;
      if (this.sitting < 0.05 && !this.seat) this.last = undefined;
      this.settle();
      return;
    }
    const ground = this.ground();
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const calm = this.place === 'climber' ? 0.6 : 1;
    const speed = (intent.sprint ? pace.sprint : pace.speed) * calm;
    const grounded = this.air === 0;
    const rate = (grounded ? pace.groundAcceleration : pace.airAcceleration) * delta;
    const dx = (intent.moveX * cos - intent.moveZ * sin) * speed - velocity.x;
    const dz = (-intent.moveX * sin - intent.moveZ * cos) * speed - velocity.z;
    const share = Math.min(1, rate / (Math.hypot(dx, dz) || 1));
    velocity.x += dx * share;
    velocity.z += dz * share;
    const next = walkOn(ground, feet, velocity.x * delta, velocity.z * delta);
    const walked = Math.hypot(next.x - feet.x, next.z - feet.z);
    if (walked < Math.hypot(velocity.x, velocity.z) * delta * 0.9) {
      velocity.x = (next.x - feet.x) / delta;
      velocity.z = (next.z - feet.z) / delta;
    }
    feet.x = next.x;
    feet.z = next.z;
    const floor = ground.floorAt(feet.x, feet.z) ?? feet.y;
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
    player.grounded = this.air === 0 && this.place !== 'climber';
    if (this.air === 0) {
      this.stride += walked;
      if (this.stride > 1.5 + Math.hypot(velocity.x, velocity.z) * 0.12) {
        this.stride = 0;
        this.events.step?.(this.surface());
      }
    }
    this.settle();
  }

  private surface(): 'stone' | 'wood' | 'grass' | 'metal' {
    const { x, z } = this.feet;
    if (this.place === 'climber') return 'metal';
    const r = Math.hypot(x, z);
    const off = Math.min(Math.abs(x), Math.abs(z));
    if (this.place === 'island')
      return r > ISLAND.canal && r < ISLAND.garden && off > ISLAND.way ? 'grass' : 'stone';
    return r > SKY.inner && (r < 27 || r > 32) ? 'grass' : 'wood';
  }

  /** Finds what the player looks at. */
  private search(): void {
    const { feet, place } = this;
    const { heading } = this.player;
    const lookX = -Math.sin(heading);
    const lookZ = -Math.cos(heading);
    this.aim = undefined;
    if (this.seat) {
      this.say('Stand up', true);
      return;
    }
    let best = 0.45;
    const offer = (aim: Aim, x: number, z: number, reach: number): void => {
      const dx = x - feet.x;
      const dz = z - feet.z;
      const d = Math.hypot(dx, dz);
      const facing = (dx * lookX + dz * lookZ) / (d || 1);
      const score = facing - d * 0.08;
      if (d > reach || score < best) return;
      best = score;
      this.aim = aim;
    };
    for (const seat of SEATS)
      if (seat.place === place) offer({ kind: 'seat', seat }, seat.x, seat.z, 2.1);
    for (const person of FOLK)
      if (person.place === place && person.lines)
        offer({ kind: 'person', person }, person.x, person.z, 3.2);
    if (place === 'sky' && !this.save.planted) offer(BED, SKY.bed.x, SKY.bed.z, 3.6);
    if (Math.hypot(feet.x - CLIMBER.x, feet.z - CLIMBER.z) < CABIN.room) this.aim = DOOR;
    this.offerText();
  }

  private offerText(): void {
    const { feet, place } = this;
    // TypeScript would remember that nothing was in view.
    const aim = this.aim as Aim | undefined;
    if (!aim) this.say(place === 'island' && feet.x < BERTH.x + 3 ? HOME : '');
    else if (aim.kind === 'bed') this.say('Plant the last seed', true);
    else if (aim.kind === 'person') this.say('Say hello', true);
    else if (aim.kind === 'seat') this.say('Sit down', true);
    else if (place === 'sky') this.say('Ride down to the sea', true);
    else if (this.ready) this.say('Ride up to the end of the tether', true);
    else this.say('The climber warms up. It takes a moment.');
  }

  private use(): void {
    const { aim } = this;
    if (this.place === 'climber') {
      if (!this.usable) return;
      this.after(() => (this.time = this.way > 0 ? RIDE.up - 8 : 7));
      return;
    }
    if (this.seat) {
      this.seat = undefined;
      return;
    }
    if (!aim || !this.usable) return;
    if (aim.kind === 'climber') this.begin(this.place === 'sky' ? -1 : 1);
    else if (aim.kind === 'seat') this.seat = this.last = aim.seat;
    else if (aim.kind === 'person') {
      const { name, lines, after } = aim.person;
      const all = (this.save.planted && after) || lines!;
      this.events.say?.(name, all[this.talks++ % all.length]!);
    } else {
      this.save = { seen: true, planted: true };
      this.aim = undefined;
      this.answersIn = ANSWER;
      this.events.planted?.();
    }
  }

  /** The way that somebody on a bench looks. */
  get resting(): Seat | undefined {
    return this.seat;
  }

  load(save: ElevatorSave): void {
    this.save = { ...save };
  }

  /** A new game. The engine puts the player somewhere else. */
  reset(): void {
    this.save = { seen: false, planted: false };
    this.visited = false;
    this.answersIn = 0;
    this.leap = undefined;
    this.fade = 1;
    this.line.rest(0);
    if (this.inside) this.leave();
  }
}
