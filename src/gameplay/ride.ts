import type { Intent } from '../player/input.ts';
import type { Player } from '../player/player.ts';
import {
  CABIN,
  cabinPose,
  closestFree,
  doorOf,
  hasCab,
  inDoorway,
  isFree,
  openSide,
  OUTSIDE,
  passengersOf,
  seatsOf,
  SLENDER,
  toSection,
  toWorld,
  walkInside,
  type Point,
  type Seat,
} from '../world/life/cabin.ts';
import { along, DEPTH, nameStops, toStation, type Station } from '../world/life/stations.ts';
import {
  CLOSING,
  REACH,
  SECTION,
  SECTIONS,
  type SectionPose,
  type Tram,
  type TramEvent,
  type Trams,
} from '../world/life/tram.ts';
import { clamp, lerp, smoothstep } from '../world/random.ts';

/** Why no tram runs before the site is restored. */
export const DEAD_LINE =
  'The overhead line is dead. The first train at the Tram Stop site must be put together.';

export interface RideEvents {
  /** Sounds of a tram near the player. `inside` is true for the one that carries them. */
  tram(event: TramEvent, place: Point, inside: boolean): void;
  /** The player steps on or off. */
  board(on: boolean): void;
  /** A tram that carries the player has left a stop, or arrives at one. */
  next(name: string, arrived: boolean): void;
  footstep(): void;
}

const { floor } = CABIN;
/** Speed among the seats. */
const PACE = { walk: 2.7, sprint: 4 } as const;
const HOP = { speed: 3.1, gravity: 16 } as const;
/** How much lower the eyes are on a seat. */
const LOWER = 0.5;
/** A tram this close is heard. */
const EARSHOT = 70;
/** The door waits this long for somebody who stands right in front of it. */
const PATIENCE = 7;
/** Seconds between the leaves of a door after which the player steps inside by themselves. */
const DAWDLE = 2.5;

const wrap = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/**
 * Trams as a place to be in. While the player is inside, their place is a pair of numbers in the
 * frame of a section, and no physics are involved. So they can't fall through the floor or be
 * pushed through a wall, however the tram moves.
 */
export class Ride {
  /** The tram that the player is in. */
  tram: Tram | undefined;
  /** What the player can do or should know, for the line at the bottom of the screen. */
  prompt = '';
  /** Whether a press of the key does something about it. */
  usable = false;
  seat: Seat | undefined;
  private index = 0;
  private x = 0;
  private z = 0;
  private up = 0;
  private rise = 0;
  /** From 0 for standing to 1 for sitting. */
  private sitting = 0;
  private last: Seat | undefined;
  private stride = 0;
  private yaw = 0;
  private patience = 0;
  private dawdled = 0;
  private aim: Seat | undefined;
  private readonly sim: Trams;
  private readonly stations: readonly Station[];
  private readonly names: string[][];
  private readonly player: Player;
  private readonly surround: (x: number, z: number) => void;
  private readonly events: Partial<RideEvents>;
  private readonly taken = new Map<Tram, Set<Seat>[]>();
  private readonly pose: SectionPose = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  private readonly spot: Point = { x: 0, y: 0, z: 0 };
  private readonly local: Point = { x: 0, y: 0, z: 0 };
  /** Where the ride has put the player. Somewhere else means that they were taken away. */
  private readonly expected: Point = { x: 0, y: 0, z: 0 };

  constructor(
    sim: Trams,
    stations: readonly Station[],
    player: Player,
    surround: (x: number, z: number) => void,
    events: Partial<RideEvents> = {},
  ) {
    this.sim = sim;
    this.stations = stations;
    this.names = nameStops(sim.tracks);
    this.player = player;
    this.surround = surround;
    this.events = events;
    sim.trams.forEach((tram, t) => {
      const sections = Array.from({ length: SECTIONS }, () => new Set<Seat>());
      for (const { section, seat } of passengersOf(t))
        sections[section]!.add(seatsOf(section)[seat]!);
      this.taken.set(tram, sections);
    });
    sim.onEvent = (event, tram) => this.hear(event, tram);
  }

  /** True while the tram moves the player, so that nothing else may. */
  get inside(): boolean {
    return this.tram !== undefined;
  }

  nameOf(tram: Tram, stop: number): string {
    const t = this.sim.tracks.indexOf(tram.track);
    return this.names[t]?.[tram.track.stops.indexOf(stop)] ?? '';
  }

  private hear(event: TramEvent, tram: Tram): void {
    const { position } = this.player;
    const inside = tram === this.tram;
    cabinPose(tram, 1, this.pose);
    const { x, y, z } = this.pose;
    if (inside || Math.hypot(x - position.x, z - position.z) < EARSHOT) {
      this.events.tram?.(event, { x, y: y + 1.5, z }, inside);
    }
    if (!inside) return;
    if (event === 'depart') this.events.next?.(this.nameOf(tram, tram.target), false);
    if (event !== 'arrive') return;
    this.events.next?.(this.nameOf(tram, tram.at), true);
    this.keepSafe(tram);
  }

  /** Whoever stops playing during a ride goes on at the last platform. */
  private keepSafe(tram: Tram): void {
    const station = this.stations.find(
      ({ track, stop }) => this.sim.tracks[track] === tram.track && Math.abs(stop - tram.at) < 1,
    );
    if (!station) return;
    const { safe } = this.player;
    safe.x = station.x;
    safe.y = station.y + along(station.top, 0) + 0.05;
    safe.z = station.z;
  }

  /**
   * Call once per frame after the trams have moved. Takes the player along and returns how far
   * they were turned.
   */
  update(delta: number, powered: boolean): number {
    const { player, tram, expected } = this;
    this.sim.rider = tram;
    if (!tram) {
      this.look(powered, delta);
      return 0;
    }
    const { position } = player;
    if (Math.hypot(position.x - expected.x, position.z - expected.z) > 0.6) {
      // A journey with the map ends the ride.
      this.leave();
      return 0;
    }
    if (inDoorway(this.index, this.x, this.z)) {
      tram.held = true;
      const { velocity } = player;
      this.dawdled = Math.hypot(velocity.x, velocity.z) > 0.3 ? 0 : this.dawdled + delta;
      // Whoever lets go of the keys right in the door would stop the tram for good.
      if (this.dawdled > DAWDLE) this.x -= Math.sign(this.x) * Math.min(0.9 * delta, 0.1);
    } else {
      this.dawdled = 0;
    }
    const turn = this.place();
    this.tell(powered);
    return turn;
  }

  /** Moves the player to their place in the tram. */
  private place(): number {
    const { player, tram, pose, spot, expected } = this;
    cabinPose(tram!, this.index, pose);
    this.locate();
    const { position } = player;
    player.shift(spot.x - position.x, spot.y - position.y, spot.z - position.z);
    expected.x = position.x;
    expected.z = position.z;
    const turn = wrap(pose.yaw - this.yaw);
    this.yaw = pose.yaw;
    return turn;
  }

  /** Writes the place of the feet in the world to `spot`. */
  private locate(): void {
    const { pose, spot, last } = this;
    const eased = smoothstep(0, 1, this.sitting);
    const x = last ? lerp(this.x, last.x, eased) : this.x;
    const z = last ? lerp(this.z, last.z + last.way * 0.02, eased) : this.z;
    toWorld(pose, x, z, this.up - LOWER * eased, spot);
    const out = Math.abs(x) - 1.2;
    if (out <= 0) return;
    // On the sill the platform takes over.
    const ground = this.platformAt(spot.x, spot.z);
    if (ground === undefined) return;
    spot.y = lerp(spot.y, ground + this.up, clamp(out / 0.25, 0, 1));
  }

  private platformAt(x: number, z: number): number | undefined {
    const station = this.stationAt(x, z, 0.5);
    return station && station.y + along(station.top, toStation(station, x, z)[1]);
  }

  /** The platform below a place. */
  private stationAt(x: number, z: number, margin = 0): Station | undefined {
    return this.stations.find((station) => {
      if (Math.abs(station.x - x) > 20 || Math.abs(station.z - z) > 20) return false;
      const [a, b] = toStation(station, x, z);
      if (Math.abs(b) > REACH) return false;
      const edge = along(station.edge, b);
      return a < edge + 0.1 + margin && a > edge - DEPTH - 0.6;
    });
  }

  /**
   * One step of the simulation. Returns true if the player is inside, so that nothing else may
   * move them.
   */
  step(delta: number, intent: Intent, yaw: number): boolean {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const wx = intent.moveX * cos - intent.moveZ * sin;
    const wz = -intent.moveX * sin - intent.moveZ * cos;
    if (!this.tram && !this.enter(wx, wz)) return false;
    this.walk(delta, intent, wx, wz, yaw);
    const { player, spot, expected } = this;
    const { position } = player;
    position.x = expected.x = spot.x;
    position.y = spot.y;
    position.z = expected.z = spot.z;
    this.surround(position.x, position.z);
    player.shift(0, 0, 0);
    player.grounded = true;
    player.riding = this.tram !== undefined;
    return true;
  }

  /** Lets the player in who walks against an open door. */
  private enter(wx: number, wz: number): boolean {
    const { player, sim, pose, local } = this;
    const { x, y, z } = player.position;
    if (player.mode !== 'walk') return false;
    for (const tram of sim.trams) {
      if (tram.doors < 0.55 || tram.wait <= 0) continue;
      for (let i = 0; i < SECTIONS; i++) {
        cabinPose(tram, i, pose);
        if (Math.abs(pose.x - x) > 9 || Math.abs(pose.z - z) > 9) continue;
        toSection(pose, x, y, z, local);
        const open = openSide(tram, i);
        const out = local.x * open;
        if (out < 0 || out > OUTSIDE || Math.abs(local.y) > 0.5) continue;
        // Right beside the opening the player slides into it.
        const door = doorOf(i);
        const slack = CABIN.door - SLENDER;
        if (Math.abs(local.z - door) > slack + 0.22) continue;
        const inward = -(wx * Math.cos(pose.yaw) - wz * Math.sin(pose.yaw)) * open;
        if (inward < 0.25) continue;
        this.tram = tram;
        this.index = i;
        this.x = local.x;
        this.z = clamp(local.z, door - slack, door + slack);
        this.up = Math.max(0, local.y);
        this.rise = this.sitting = this.stride = 0;
        this.seat = this.last = this.aim = undefined;
        this.yaw = pose.yaw;
        sim.rider = tram;
        sim.call = undefined;
        this.keepSafe(tram);
        this.events.board?.(true);
        return true;
      }
    }
    return false;
  }

  private leave(): void {
    this.tram = this.seat = this.last = this.aim = undefined;
    this.sim.rider = undefined;
    this.prompt = '';
    this.usable = false;
    this.player.riding = false;
    this.events.board?.(false);
  }

  private walk(delta: number, intent: Intent, wx: number, wz: number, yaw: number): void {
    const { player, pose, tram } = this;
    const { velocity } = player;
    cabinPose(tram!, this.index, pose);
    if (intent.interact) this.useSeat();
    const wish = Math.hypot(intent.moveX, intent.moveZ);
    if (this.seat && (wish > 0.4 || intent.jump)) this.seat = undefined;
    this.sitting = clamp(this.sitting + (this.seat ? 2.6 : -3.2) * delta, 0, 1);
    if (this.sitting === 0 && !this.seat) this.last = undefined;

    const speed = this.sitting > 0.3 ? 0 : intent.sprint ? PACE.sprint : PACE.walk;
    const share = 1 - Math.exp(-11 * delta);
    velocity.x = lerp(velocity.x, wx * speed, share);
    velocity.z = lerp(velocity.z, wz * speed, share);
    velocity.y = 0;
    const cos = Math.cos(pose.yaw);
    const sin = Math.sin(pose.yaw);
    const dx = (velocity.x * cos - velocity.z * sin) * delta;
    const dz = (velocity.x * sin + velocity.z * cos) * delta;
    const open = openSide(tram!, this.index);
    if (!isFree(this.index, this.x, this.z, open)) {
      // The doors have closed, or a bend has moved the next section a little.
      const free = closestFree(this.index, this.x, this.z);
      const back = Math.min(1, (3 * delta) / (Math.hypot(free.x - this.x, free.z - this.z) || 1));
      this.x = lerp(this.x, free.x, back);
      this.z = lerp(this.z, free.z, back);
    } else {
      const { x, z } = walkInside(this.index, { x: this.x, z: this.z }, dx, dz, open);
      const walked = Math.hypot(x - this.x, z - this.z);
      // Walls stop the player instead of storing force.
      if (walked < Math.hypot(dx, dz) * 0.5) {
        velocity.x *= 0.6;
        velocity.z *= 0.6;
      }
      this.x = x;
      this.z = z;
      this.stride += walked;
      if (this.stride > 1.3) {
        this.stride = 0;
        this.events.footstep?.();
      }
    }

    if (intent.jump && this.up === 0 && this.sitting < 0.1) this.rise = HOP.speed;
    this.up += this.rise * delta;
    this.rise -= HOP.gravity * delta;
    if (this.up <= 0) this.up = this.rise = 0;

    this.passJoint();
    player.lean = 0;
    player.heading = yaw;
    this.locate();
    this.findSeat(yaw);
    if (this.x * open > OUTSIDE) {
      // Outside the platform carries the player again.
      const { spot } = this;
      this.leave();
      spot.y = (this.platformAt(spot.x, spot.z) ?? spot.y) + this.up + 0.02;
    }
  }

  /** Goes on in the frame of the next section. */
  private passJoint(): void {
    const { index, pose, local } = this;
    const flipped = index === SECTIONS - 1;
    const ahead = flipped ? -this.z : this.z;
    if (Math.abs(ahead) < SECTION / 2 + 0.04) return;
    const next = index + (ahead > 0 ? -1 : 1);
    if (next < 0 || next >= SECTIONS) return;
    const { spot, tram } = this;
    toWorld(pose, this.x, this.z, this.up, spot);
    cabinPose(tram!, next, pose);
    toSection(pose, spot.x, spot.y, spot.z, local);
    this.index = next;
    this.x = local.x;
    this.z = local.z;
    this.yaw = pose.yaw;
  }

  private isTaken(seat: Seat): boolean {
    return this.taken.get(this.tram!)![this.index]!.has(seat);
  }

  /** The free seat that the player looks at. */
  private findSeat(yaw: number): void {
    this.aim = undefined;
    if (!this.tram || this.seat || this.up > 0) return;
    const turn = yaw - this.pose.yaw;
    const lookX = -Math.sin(turn);
    const lookZ = -Math.cos(turn);
    let best = 0.35;
    for (const seat of seatsOf(this.index)) {
      const dx = seat.x - this.x;
      const dz = seat.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.25 || this.isTaken(seat)) continue;
      const score = (dx * lookX + dz * lookZ) / (d || 1) - d * 0.3;
      if (score < best) continue;
      best = score;
      this.aim = seat;
    }
  }

  private useSeat(): void {
    if (this.seat) this.seat = undefined;
    else if (this.aim && this.sitting === 0) this.seat = this.last = this.aim;
  }

  /** Text while the player is inside. */
  private tell(powered: boolean): void {
    const tram = this.tram!;
    this.usable = false;
    this.prompt = '';
    if (this.seat) {
      this.usable = true;
      this.prompt = 'Stand up';
    } else if (this.aim) {
      this.usable = true;
      this.prompt = 'Sit down';
    } else if (!powered) this.prompt = DEAD_LINE;
    else if (tram.wait > CLOSING) this.prompt = 'The doors are open. Walk out, or stay on board.';
    else if (tram.wait <= 0) this.prompt = `Next stop: ${this.nameOf(tram, tram.target)}`;
  }

  /** Text on a platform. Whoever waits there gets the next tram sooner. */
  private look(powered: boolean, delta: number): void {
    const { player, sim } = this;
    this.prompt = '';
    this.usable = false;
    const { x, y, z } = player.position;
    const station = player.mode === 'walk' ? this.stationAt(x, z) : undefined;
    sim.call = undefined;
    if (!station || Math.abs(y - station.y) > 1.2) return;
    const track = sim.tracks[station.track]!;
    const call = { track, stop: station.stop, direction: station.direction };
    const next = sim.nextAt(call);
    if (!powered) {
      this.prompt = DEAD_LINE;
      return;
    }
    sim.call = call;
    if (!next) return;
    const { tram, metres } = next;
    if (metres < 1 && tram.wait > 0) {
      if (tram.wait > CLOSING)
        this.prompt = `Tram to ${station.towards}. Walk in through an open door.`;
      // The driver waits a moment for somebody at the door.
      if (this.isAtDoor(tram, x, z)) {
        this.patience += delta;
        if (this.patience < PATIENCE) tram.held = true;
      }
      return;
    }
    this.patience = 0;
    // It is just about to leave. The next one is on its way as soon as this one is gone.
    if (metres < 1) return;
    if (tram.blocked && tram.speed < 0.3) {
      this.prompt = 'Step back from the rails, so that the tram can reach its stop.';
      return;
    }
    const metresText = Math.max(10, Math.round(metres / 10) * 10);
    this.prompt = `Tram to ${station.towards}, ${metresText} m away`;
  }

  private isAtDoor(tram: Tram, x: number, z: number): boolean {
    const { pose, local } = this;
    for (let i = 0; i < SECTIONS; i++) {
      cabinPose(tram, i, pose);
      toSection(pose, x, pose.y + floor, z, local);
      if (Math.abs(local.z - doorOf(i)) < 1 && Math.abs(local.x) < 2.4) return true;
    }
    return false;
  }

  /** Whether the player is in a part with a driver, for sounds. */
  get atCab(): boolean {
    return this.tram !== undefined && hasCab(this.index);
  }
}
