import type { Intent } from '../player/input.ts';
import type { Player } from '../player/player.ts';
import {
  type Airline,
  type Airship,
  CASTING,
  GATE,
  onAirway,
  type ShipEvent,
  type ShipPose,
} from '../world/life/airline.ts';
import {
  closestAboard,
  fromShip,
  GANGWAY,
  halfAt,
  isAboard,
  isOut,
  onGangway,
  OPENING,
  SEATS,
  SIDE,
  takenSeats,
  toShip,
  walkAboard,
  type Seat,
} from '../world/life/gondola.ts';
import {
  EDGE,
  HIGH,
  LIFT_DECK,
  LIFT_FOOT,
  liftPath,
  onPort,
  PASS,
  PORT,
  toPort,
  type Place,
} from '../world/life/skyport.ts';
import { clamp, lerp, smoothstep } from '../world/random.ts';

/** Something that the pilot tells about when the ship passes it. */
export interface Sight {
  title: string;
  text: string;
  x: number;
  z: number;
  /** Tells it at the closest place, this many metres early. */
  early: number;
}

/** In the order of the way. They are true whether the city sleeps or is awake. */
export const SIGHTS: readonly Sight[] = [
  {
    title: 'Garden of Mirrors',
    text: 'One of the light gardens. They were our school, and nobody ever skipped it.',
    x: 144,
    z: -496,
    early: 90,
  },
  {
    title: 'Solar Array',
    text: 'From up here you can see why the children called it the sunflower.',
    x: 455,
    z: -640,
    early: 120,
  },
  {
    title: 'The sea is ahead',
    text: 'The thin line above the water is the space elevator. Its gardens are too high for us.',
    x: 640,
    z: -330,
    early: 20,
  },
  {
    title: 'The workshops',
    text: 'Our hull was sewn down there. The sail of the very first ship became a wing.',
    x: 560,
    z: -60,
    early: 40,
  },
  {
    title: 'Now between the towers',
    text: 'Keep your hands inside. Sometimes a balcony waves back.',
    x: 300,
    z: 70,
    early: 60,
  },
  {
    title: 'The central tower',
    text: 'Three hundred metres. Every pilot greets it, because it was here first.',
    x: 40,
    z: 60,
    early: 70,
  },
  {
    title: 'The canals',
    text: 'There is a window in the floor at the back. The canals look best from there.',
    x: -300,
    z: 260,
    early: 40,
  },
  {
    title: 'The western hills',
    text: 'Here the wind does the work. We only tell it where we would like to go.',
    x: -640,
    z: -60,
    early: 0,
  },
  {
    title: 'Wind Turbine',
    text: 'We keep our distance. Both of us are proud of our wings.',
    x: -500,
    z: -690,
    early: 130,
  },
];

export interface VoyageEvents {
  /** What a ship at the port does. `inside` is true for the one that carries the player. */
  ship(event: ShipEvent, place: Place, inside: boolean): void;
  /** The player comes on board or leaves. */
  board(on: boolean): void;
  sight(sight: Sight): void;
  lift(): void;
  footstep(): void;
}

const PACE = { walk: 2.9, sprint: 4.6 } as const;
const HOP = { speed: 3.4, gravity: 16 } as const;
/** How much lower the eyes are on a bench. */
const LOWER = 0.5;
/** Seconds of the ride with the lift. */
const LIFT_TIME = 8.5;
const LIFT_REACH = 1.9;
/** A jump over the railing: seconds, how far out it leads and how high. */
const VAULT = { time: 0.42, out: 0.75, high: 0.95 } as const;
/** Speed to the side when the player lets go. */
const PUSH = 4.4;
/** The gangway waits this long for somebody who stands in front of it. */
const PATIENCE = 8;
/** Seconds on the gangway after which the player goes on by themselves. */
const DAWDLE = 2.5;
/** Seconds of the advice after a jump. */
const ADVICE = 3;

const wrap = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/**
 * Airships as a place to be in. On board, the place of the player is a pair of numbers in the
 * frame of the ship, and no physics are involved. So nobody can fall through the floor or be pushed
 * over the railing, however the ship moves. It also runs the lift of the sky port.
 */
export class Voyage {
  /** The ship that the player is on. */
  ship: Airship | undefined;
  /** What the player can do or should know, for the line at the bottom of the screen. */
  prompt = '';
  /** Whether a press of the key does something about it. */
  usable = false;
  seat: Seat | undefined;
  private x = 0;
  private z = 0;
  private up = 0;
  private rise = 0;
  private sitting = 0;
  private last: Seat | undefined;
  private aim: Seat | undefined;
  private stride = 0;
  private yaw = 0;
  private patience = 0;
  private dawdled = 0;
  /** Side of the railing over which the player jumps, and the seconds since then. */
  private vault: { side: number; from: number; time: number } | undefined;
  private advice = 0;
  private lift: 'up' | 'down' | undefined;
  /** True until somebody who came up with the lift walks away from it. */
  private fresh = false;
  private readonly sim: Airline;
  private readonly player: Player;
  private readonly ground: number;
  private readonly surround: (x: number, z: number) => void;
  private readonly events: Partial<VoyageEvents>;
  /** Places on the way at which the pilot speaks. */
  private readonly marks: { at: number; sight: Sight }[];
  /** Where the ship was in the last frame, so that no mark is missed or told twice. */
  private passed = 0;
  /** True when the ship has brought the player back to the port. */
  private returned = false;
  private readonly pose: ShipPose = { x: 0, y: 0, z: 0, yaw: 0 };
  private readonly spot: Place = { x: 0, y: 0, z: 0 };
  private readonly local: Place = { x: 0, y: 0, z: 0 };
  /** Where the ride has put the player. Somewhere else means that they were taken away. */
  private readonly expected: Place = { x: 0, y: 0, z: 0 };

  constructor(
    sim: Airline,
    ground: number,
    player: Player,
    surround: (x: number, z: number) => void,
    events: Partial<VoyageEvents> = {},
  ) {
    this.sim = sim;
    this.ground = ground;
    this.player = player;
    this.surround = surround;
    this.events = events;
    this.marks = SIGHTS.map((sight) => ({ at: this.closest(sight) - sight.early, sight }));
    sim.onEvent = (event, ship) => this.hear(event, ship);
  }

  /** True while a ship moves the player, so that nothing else may. */
  get inside(): boolean {
    return this.ship !== undefined;
  }

  /** The player has a wing, so they may leave wherever they like. */
  private get flies(): boolean {
    return this.player.gear.has('glider');
  }

  private closest({ x, z }: Sight): number {
    const { way } = this.sim;
    let best = 0;
    let least = Infinity;
    for (let at = 0; at < way.length; at += 6) {
      onAirway(way, at, this.spot);
      const d = Math.hypot(this.spot.x - x, this.spot.z - z);
      if (d >= least) continue;
      least = d;
      best = at;
    }
    return best;
  }

  private hear(event: ShipEvent, ship: Airship): void {
    const inside = ship === this.ship;
    if (inside && event === 'arrive') this.returned = true;
    if (event === 'depart') this.returned = false;
    this.sim.pose(ship, this.pose);
    const { x, y, z } = this.pose;
    const { position } = this.player;
    if (inside || Math.hypot(x - position.x, z - position.z) < 90)
      this.events.ship?.(event, { x, y, z }, inside);
  }

  /** Whoever stops playing during the flight goes on at the port. */
  private keepSafe(): void {
    const { x, y, z } = onPort(this.ground, LIFT_DECK.x + 1, HIGH + 0.05, 0);
    Object.assign(this.player.safe, { x, y, z });
  }

  /**
   * Call once per frame after the ships have moved. Takes the player along and returns how far
   * they were turned.
   */
  update(delta: number): number {
    const { player, ship, expected, sim } = this;
    sim.rider = ship;
    sim.called = false;
    this.advice = Math.max(0, this.advice - delta);
    if (!ship) {
      this.look(delta);
      return 0;
    }
    const { position, velocity } = player;
    if (Math.hypot(position.x - expected.x, position.z - expected.z) > 0.8) {
      // A journey with the map ends the ride.
      this.leave();
      return 0;
    }
    if (!this.vault && onGangway(this.x, this.z)) {
      ship.held = true;
      this.dawdled = Math.hypot(velocity.x, velocity.z) > 0.3 ? 0 : this.dawdled + delta;
      if (this.dawdled > DAWDLE) this.x -= SIDE * Math.min(0.9 * delta, 0.1);
    } else {
      this.dawdled = 0;
    }
    for (const { at, sight } of this.marks)
      if (ship.wait <= 0 && this.passed < at && ship.at >= at) this.events.sight?.(sight);
    this.passed = ship.at;
    const turn = this.place();
    this.tell();
    return turn;
  }

  private place(): number {
    const { player, pose, spot, expected } = this;
    this.sim.pose(this.ship!, pose);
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
    const eased = smoothstep(0, 1, this.sitting);
    const { last } = this;
    const x = last ? lerp(this.x, last.x, eased) : this.x;
    const z = last ? lerp(this.z, last.z, eased) : this.z;
    fromShip(this.pose, x, this.up - LOWER * eased, z, this.spot);
  }

  /**
   * One step of the simulation. Returns true if the player is on board, so that nothing else may
   * move them.
   */
  step(delta: number, intent: Intent, yaw: number): boolean {
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const wx = intent.moveX * cos - intent.moveZ * sin;
    const wz = -intent.moveX * sin - intent.moveZ * cos;
    const { player } = this;
    if (!this.ship) {
      if (intent.interact && this.ride()) return false;
      if (!this.enter(wx, wz) && !this.land()) return false;
    }
    this.walk(delta, intent, wx, wz, yaw);
    const { spot, expected } = this;
    const { position } = player;
    position.x = expected.x = spot.x;
    position.y = spot.y;
    position.z = expected.z = spot.z;
    this.surround(position.x, position.z);
    player.shift(0, 0, 0);
    player.grounded = this.ship !== undefined && !this.vault;
    player.riding = this.ship !== undefined;
    return true;
  }

  /** Starts the lift when the player stands in front of it. */
  private ride(): boolean {
    const { player, lift, ground } = this;
    if (!lift) return false;
    const path = liftPath(ground);
    if (lift === 'down') path.reverse();
    this.fresh = lift === 'up';
    const { x, y, z } = player.position;
    path[0] = { x, y, z };
    player.carry(path, LIFT_TIME);
    this.lift = undefined;
    this.prompt = '';
    this.usable = false;
    this.events.lift?.();
    return true;
  }

  private start(ship: Airship, x: number, z: number, up: number): void {
    this.ship = ship;
    this.x = x;
    this.z = z;
    this.up = up;
    this.rise = this.sitting = this.stride = this.dawdled = 0;
    this.seat = this.last = this.aim = this.vault = undefined;
    this.yaw = this.pose.yaw;
    this.passed = ship.at;
    this.returned = false;
    this.sim.rider = ship;
    this.sim.called = false;
    this.keepSafe();
    this.events.board?.(true);
  }

  /** Lets the player in who walks onto the gangway. */
  private enter(wx: number, wz: number): boolean {
    const { player, sim, pose, local } = this;
    if (player.mode !== 'walk') return false;
    const { x, y, z } = player.position;
    const ship = sim.ships.find((other) => other.wait > 0 && isOut(other));
    if (!ship) return false;
    toShip(sim.pose(ship, pose), x, y, z, local);
    const out = local.x * SIDE;
    if (out < 1.5 || out > GANGWAY || Math.abs(local.y) > 0.6) return false;
    const slack = OPENING - 0.27;
    if (Math.abs(local.z - GATE) > slack + 0.25) return false;
    const inward = -(wx * Math.cos(pose.yaw) - wz * Math.sin(pose.yaw)) * SIDE;
    // Past the edge of the deck there is only the gangway.
    if (inward < 0.25 && out > GANGWAY - 0.35) return false;
    this.start(ship, local.x, clamp(local.z, GATE - slack, GATE + slack), Math.max(0, local.y));
    return true;
  }

  /** Whoever steers a glider into a gondola may stay. */
  private land(): boolean {
    const { player, sim, pose, local } = this;
    if (player.mode !== 'glide' && (player.mode !== 'walk' || player.grounded)) return false;
    if (this.advice > 0 || player.velocity.y > 1) return false;
    const { x, y, z } = player.position;
    for (const ship of sim.ships) {
      sim.pose(ship, pose);
      if (Math.abs(pose.x - x) > 20 || Math.abs(pose.z - z) > 20) continue;
      toShip(pose, x, y, z, local);
      if (local.y < 0 || local.y > 2.3 || Math.abs(local.x) > halfAt(local.z)) continue;
      if (local.z > 15 || local.z < -9) continue;
      const free = closestAboard(local.x, local.z);
      const up = local.y;
      // Folds the wing.
      player.teleport(x, y, z);
      this.start(ship, free.x, free.z, up);
      return true;
    }
    return false;
  }

  private leave(): void {
    this.ship = this.seat = this.last = this.aim = this.vault = undefined;
    this.sim.rider = undefined;
    this.prompt = '';
    this.usable = false;
    this.player.riding = false;
    this.events.board?.(false);
  }

  private walk(delta: number, intent: Intent, wx: number, wz: number, yaw: number): void {
    const { player, pose } = this;
    const ship = this.ship!;
    const { velocity } = player;
    this.sim.pose(ship, pose);
    player.lean = 0;
    player.heading = yaw;
    if (this.vault) {
      this.climbOver(delta);
      return;
    }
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
    const open = isOut(ship);
    if (!isAboard(this.x, this.z, open)) {
      const free = closestAboard(this.x, this.z);
      const back = Math.min(1, (3 * delta) / (Math.hypot(free.x - this.x, free.z - this.z) || 1));
      this.x = lerp(this.x, free.x, back);
      this.z = lerp(this.z, free.z, back);
    } else {
      const { x, z } = walkAboard({ x: this.x, z: this.z }, dx, dz, open);
      const walked = Math.hypot(x - this.x, z - this.z);
      if (walked < Math.hypot(dx, dz) * 0.5) {
        velocity.x *= 0.6;
        velocity.z *= 0.6;
      }
      this.x = x;
      this.z = z;
      this.stride += walked;
      if (this.stride > 1.35) {
        this.stride = 0;
        this.events.footstep?.();
      }
    }

    if (intent.jump && this.up === 0 && this.sitting < 0.1) {
      const side = this.edge(yaw);
      if (side !== 0 && this.flies) {
        this.vault = { side, from: this.x, time: 0 };
        this.locate();
        return;
      }
      this.rise = HOP.speed;
    }
    this.up += this.rise * delta;
    this.rise -= HOP.gravity * delta;
    if (this.up <= 0) this.up = this.rise = 0;

    this.locate();
    this.findSeat(yaw);
    if (this.x * SIDE > GANGWAY) {
      // On the deck the player walks on their own again.
      const { spot } = this;
      this.leave();
      spot.y = this.ground + HIGH + this.up + 0.02;
    }
  }

  /** The side of the railing that the player looks over, or 0. */
  private edge(yaw: number): number {
    const side = Math.sign(this.x);
    if (Math.abs(this.x) < halfAt(this.z) - 0.75 || this.z > 13) return 0;
    // Below that side is the deck.
    if (this.ship!.wait > 0 && side === SIDE) return 0;
    const turn = yaw - this.pose.yaw;
    return -Math.sin(turn) * side > 0.3 ? side : 0;
  }

  private climbOver(delta: number): void {
    const { vault, player, pose } = this;
    const { side, from } = vault!;
    vault!.time += delta;
    const t = Math.min(1, vault!.time / VAULT.time);
    this.x = lerp(from, side * (halfAt(this.z) + VAULT.out), smoothstep(0.1, 1, t));
    this.up = VAULT.high * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.5);
    this.locate();
    if (t < 1) return;
    const { speed } = this.ship!;
    const c = Math.cos(pose.yaw);
    const s = Math.sin(pose.yaw);
    this.leave();
    // They keep the speed of the ship, so that it doesn't fly away below their feet.
    player.velocity.x = s * speed + c * side * PUSH;
    player.velocity.z = c * speed - s * side * PUSH;
    player.velocity.y = 3;
    this.advice = ADVICE;
  }

  private findSeat(yaw: number): void {
    this.aim = undefined;
    if (!this.ship || this.seat || this.up > 0) return;
    const turn = yaw - this.pose.yaw;
    const lookX = -Math.sin(turn);
    const lookZ = -Math.cos(turn);
    let best = 0.35;
    for (const seat of SEATS) {
      const dx = seat.x - this.x;
      const dz = seat.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d > 1.25 || dx * seat.way > 0 || this.isTaken(seat)) continue;
      const score = (dx * lookX + dz * lookZ) / (d || 1) - d * 0.3;
      if (score < best) continue;
      best = score;
      this.aim = seat;
    }
  }

  private isTaken(seat: Seat): boolean {
    return takenSeats(this.sim.ships.indexOf(this.ship!)).includes(SEATS.indexOf(seat));
  }

  private useSeat(): void {
    if (this.seat) this.seat = undefined;
    else if (this.aim && this.sitting === 0) this.seat = this.last = this.aim;
  }

  /** Text on board. */
  private tell(): void {
    const ship = this.ship!;
    this.usable = false;
    this.prompt = '';
    if (this.vault) return;
    if (this.seat) {
      this.usable = true;
      this.prompt = 'Stand up';
    } else if (this.aim) {
      this.usable = true;
      this.prompt = 'Sit down';
    } else if (ship.wait > CASTING)
      this.prompt = this.returned
        ? 'Back at the Sky Port. Get off here, or stay for one more round.'
        : 'All aboard. We leave in a moment.';
    else if (this.edge(this.player.heading) !== 0 && this.flies)
      this.prompt = 'Jump over the railing to fly on your own';
    else if (ship.wait <= 0 && this.sim.way.length - ship.at < 260)
      this.prompt = 'We are about to moor at the Sky Port';
  }

  /** Text at the port. Whoever waits there gets the next ship sooner. */
  private look(delta: number): void {
    const { player, sim, ground } = this;
    this.prompt = '';
    this.usable = false;
    this.lift = undefined;
    const { x, y, z } = player.position;
    if (this.advice > 0 && player.mode === 'walk' && !player.grounded) {
      this.prompt = 'Jump once more to open your wing';
      return;
    }
    if (player.mode === 'glide' || player.mode === 'lift') this.advice = 0;
    const [px, pz] = toPort(x, z);
    const high = y - ground;
    if (Math.abs(px) > 20 || Math.abs(pz) > 20 || player.mode !== 'walk') return;
    if (Math.abs(high - LIFT_FOOT.y) < 1 && Math.hypot(px - LIFT_FOOT.x, pz) < LIFT_REACH) {
      this.lift = 'up';
      this.usable = true;
      this.prompt = 'Take the lift up to the airships';
      return;
    }
    if (high < HIGH - 1.5 || high > HIGH + 7) return;
    sim.called = true;
    const { ship, seconds } = sim.next();
    const waits = ship.wait > 0;
    // The crew waits a moment for somebody at the gangway.
    if (waits && Math.abs(pz) < 1.6 && px > EDGE - 3) {
      this.patience += delta;
      if (this.patience < PATIENCE) ship.held = true;
    }
    if (!waits) this.patience = 0;
    if (waits && !isOut(ship) && px > EDGE - 0.75 && Math.abs(pz) < PASS + 0.35) {
      // The barrier rises again, so nobody may stand in its way.
      const back = Math.min(2 * delta, 0.1);
      player.shift(-Math.cos(PORT.angle) * back, 0, -Math.sin(PORT.angle) * back);
    }
    const boards = waits && isOut(ship) && ship.wait > CASTING;
    const near = px < LIFT_DECK.x + 0.8 && Math.hypot(px - LIFT_DECK.x, pz) < LIFT_REACH;
    if (!near) this.fresh = false;
    // Whoever has just come up wants to hear about the ship, whoever comes back wants to go down.
    if (near && !(boards && this.fresh)) {
      this.lift = 'down';
      this.usable = true;
      this.prompt = 'Take the lift down';
      return;
    }
    if (boards) {
      this.prompt = 'The airship is here. Walk over the gangway.';
      return;
    }
    if (waits) this.prompt = ship.wait > CASTING ? 'The gangway comes down' : 'It casts off';
    else if (seconds < 26) this.prompt = 'An airship is about to moor';
    else this.prompt = `The next airship comes in ${Math.round(seconds / 10) * 10} seconds`;
  }
}
