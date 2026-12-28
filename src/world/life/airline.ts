import type { CityPlan } from '../plan/plan.ts';
import { clamp, lerp, smoothstep } from '../random.ts';
import { BERTH, HIGH, onPort, portGround, type Place } from './skyport.ts';

/** Height of the floor of a gondola in the frame of its ship, whose origin lies in the hull. */
export const FLOOR = -8.4;
/** Where the gangway of a ship is along its length. */
export const GATE = -1;

const STEP = 2;
const CRUISE = 13;
const ACCELERATE = 0.6;
const BRAKE = 0.55;
/** Fastest turn that is pleasant to look at from on board, in radians per second. */
const TURN = 0.085;
/** Seconds at the berth, and how long before the departure the gangway begins to fold. */
const DWELL = 20;
export const CASTING = 3.4;
const GATE_TIME = 1.7;
export const SHIPS = 5;
/** Free way that a ship keeps to the one in front of it, from middle to middle. */
const GAP = 120;
/** Far away, ships hurry while the player waits on the deck. */
const HURRY = { from: 330, speed: 25 } as const;
/** Slow rise and fall in the wind, in metres. It calms down towards the berth. */
const SWELL = 0.7;

/** The closed way of the airships. Place 0 is the berth at the sky port. */
export interface Airway {
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  /** Fastest comfortable speed at each point. */
  limit: Float32Array;
  length: number;
}

/**
 * Corners that pull the way in a wide curve over the city: x, z and the height of the ship above
 * the sea. It passes the solar array, the market, the towers of the centre, the canals and the
 * wind turbine. The tests check that nothing is in the way.
 */
const CORNERS: readonly (readonly [x: number, z: number, y: number])[] = [
  [160, -424, 84],
  [280, -462, 97],
  [390, -520, 110],
  [500, -550, 116],
  [592, -492, 116],
  [628, -370, 110],
  [608, -230, 104],
  [562, -100, 104],
  [500, 10, 110],
  [405, 66, 122],
  [317, 66, 134],
  [247, 93, 141],
  [180, 110, 144],
  [105, 112, 144],
  [30, 106, 140],
  [-42, 104, 134],
  [-103, 142, 126],
  [-170, 192, 112],
  [-260, 240, 94],
  [-360, 290, 82],
  [-470, 310, 78],
  [-580, 270, 80],
  [-645, 160, 84],
  [-655, 30, 88],
  [-640, -110, 92],
  [-630, -250, 97],
  [-625, -390, 104],
  [-592, -505, 110],
  [-520, -578, 110],
  [-428, -572, 104],
  [-360, -510, 94],
  [-312, -463, 84],
  [-262, -431, 75],
];
/** Along the berth the way is straight and level. Metres from the berth. */
const RUNWAY = [-110, -72, -36, 0, 36, 75, 120] as const;

export function buildAirway(plan: Pick<CityPlan, 'height'>): Airway {
  const ground = portGround(plan);
  const berth = (z: number): readonly [number, number, number] => {
    const p = onPort(ground, BERTH, HIGH - FLOOR, z - GATE);
    return [p.x, p.z, p.y];
  };
  const corners = [...RUNWAY.map(berth), ...CORNERS];
  const n = corners.length;
  const FINE = 40;
  // A cubic B-spline bends evenly, so that nobody on board feels a jerk.
  const at = (u: number, k: 0 | 1 | 2): number => {
    const i = Math.floor(u);
    const t = u - i;
    const p = (d: number): number => corners[(((i + d) % n) + n) % n]![k];
    return (
      ((1 - t) ** 3 * p(-1) +
        (3 * t ** 3 - 6 * t * t + 4) * p(0) +
        (-3 * t ** 3 + 3 * t * t + 3 * t + 1) * p(1) +
        t ** 3 * p(2)) /
      6
    );
  };
  const start = RUNWAY.indexOf(0);
  const run = [0];
  for (let i = 1; i <= n * FINE; i++) {
    const a = start + (i - 1) / FINE;
    const b = start + i / FINE;
    run.push(run[i - 1]! + Math.hypot(at(b, 0) - at(a, 0), at(b, 1) - at(a, 1)));
  }
  const length = run.at(-1)!;
  const count = Math.round(length / STEP);
  const way: Airway = {
    x: new Float32Array(count),
    y: new Float32Array(count),
    z: new Float32Array(count),
    limit: new Float32Array(count),
    length,
  };
  let k = 0;
  for (let i = 0; i < count; i++) {
    const wish = (i / count) * length;
    while (run[k + 1]! < wish) k++;
    const u = start + (k + (wish - run[k]!) / (run[k + 1]! - run[k]!)) / FINE;
    way.x[i] = at(u, 0);
    way.z[i] = at(u, 1);
    way.y[i] = at(u, 2);
  }
  limitSpeed(way);
  return way;
}

/** Slow in bends, and it brakes before them. */
function limitSpeed({ x, z, limit }: Airway): void {
  const n = x.length;
  const reach = 6;
  for (let i = 0; i < n; i++) {
    const a = (i + n - reach) % n;
    const b = (i + reach) % n;
    const ax = x[i]! - x[a]!;
    const az = z[i]! - z[a]!;
    const bx = x[b]! - x[i]!;
    const bz = z[b]! - z[i]!;
    const turn = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
    limit[i] = Math.min(CRUISE, (TURN * reach * STEP) / Math.max(turn, 1e-4));
  }
  for (let k = 2 * n; k > 0; k--) {
    const i = k % n;
    limit[i] = Math.min(limit[i]!, Math.sqrt(limit[(i + 1) % n]! ** 2 + BRAKE * STEP));
  }
}

const wrapIndex = (i: number, n: number): number => ((i % n) + n) % n;

/** A place on the way, on a smooth curve through its points. */
export function onAirway(way: Airway, at: number, out: Place): Place {
  const n = way.x.length;
  const step = way.length / n;
  const u = at / step;
  const i = Math.floor(u);
  const t = u - i;
  const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((k) => wrapIndex(k, n)) as [
    number,
    number,
    number,
    number,
  ];
  const mix = (v: Float32Array): number =>
    0.5 *
    (2 * v[b]! +
      (v[c]! - v[a]!) * t +
      (2 * v[a]! - 5 * v[b]! + 4 * v[c]! - v[d]!) * t * t +
      (3 * v[b]! - v[a]! - 3 * v[c]! + v[d]!) * t * t * t);
  out.x = mix(way.x);
  out.y = mix(way.y);
  out.z = mix(way.z);
  return out;
}

export interface Airship {
  /** Metres from the berth along the way. */
  at: number;
  speed: number;
  /** Seconds until the departure, or 0 on the way. */
  wait: number;
  /** How far the gangway is out, from 0 to 1. */
  gate: number;
  /** Somebody stands on the gangway. */
  held: boolean;
  /** For small differences between the ships. */
  seed: number;
}

/** The ship looks to +z when its yaw is 0, and turns towards +x. It never leans. */
export interface ShipPose extends Place {
  yaw: number;
}

export type ShipEvent = 'arrive' | 'open' | 'close' | 'depart';

/** Airships that fly around the city and moor at the sky port. */
export class Airline {
  readonly way: Airway;
  readonly ships: Airship[];
  /** The ship that carries the player. */
  rider: Airship | undefined;
  /** The player waits on the deck. */
  called = false;
  onEvent: (event: ShipEvent, ship: Airship) => void = () => {};
  private time = 0;
  /** Seconds after the departure at which a ship passes each point of the way. */
  private readonly clock: Float32Array;
  private readonly front: Place = { x: 0, y: 0, z: 0 };
  private readonly back: Place = { x: 0, y: 0, z: 0 };

  constructor(plan: Pick<CityPlan, 'height'>) {
    this.way = buildAirway(plan);
    const { length, limit } = this.way;
    const n = limit.length;
    const create = (seed: number): Airship => ({
      at: 0,
      speed: 0,
      wait: 0,
      gate: 0,
      held: false,
      seed,
    });
    // One ship flies the whole round, so that all of them can start at even distances in time.
    const scout = create(0);
    this.ships = [scout];
    this.clock = new Float32Array(n + 1);
    const TICK = 0.1;
    let seconds = 0;
    for (let i = 0; scout.wait <= 0; seconds += TICK) {
      this.fly(scout, TICK);
      const reached = scout.wait > 0 ? n : (scout.at / length) * n;
      while (i < reached) this.clock[++i] = seconds + TICK;
    }
    const round = seconds + DWELL;
    this.ships = Array.from({ length: SHIPS }, (_, i) => {
      const ship = create((i * 0.618 + 0.2) % 1);
      // The first one moors half a minute after the start of the game.
      const time = seconds - 30 - (i * round) / SHIPS;
      const late = time < 0 ? time + round : time;
      if (late > seconds) return { ...ship, wait: round - late };
      const k = this.clock.findIndex((passed) => passed > late);
      return { ...ship, at: (k / n) * length, speed: limit[k % n]! };
    });
  }

  /** Metres to the berth, the short way around. */
  private away({ at }: Airship): number {
    return Math.min(at, this.way.length - at);
  }

  pose(ship: Airship, out: ShipPose): ShipPose {
    const { way, front, back } = this;
    onAirway(way, ship.at + 9, front);
    onAirway(way, ship.at - 9, back);
    onAirway(way, ship.at, out);
    out.yaw = Math.atan2(front.x - back.x, front.z - back.z);
    const calm = smoothstep(30, 190, this.away(ship));
    out.y += Math.sin(this.time * 0.27 + ship.seed * 20) * SWELL * calm;
    return out;
  }

  /** The ship that moors next or is there, the metres that it has to go, and about how long. */
  next(): { ship: Airship; metres: number; seconds: number } {
    const { length } = this.way;
    let ship = this.ships[0]!;
    let metres = Infinity;
    for (const other of this.ships) {
      const left = other.wait > 0 ? 0 : length - other.at;
      if (left >= metres) continue;
      metres = left;
      ship = other;
    }
    const { clock } = this;
    const last = clock.length - 1;
    const passed = clock[Math.round((ship.at / length) * last)]!;
    return { ship, metres, seconds: metres > 0 ? clock[last]! - passed : 0 };
  }

  update(delta: number): void {
    if (delta <= 0) return;
    this.time += delta;
    for (const ship of this.ships) {
      if (ship.wait > 0) this.stand(ship, delta);
      else this.fly(ship, delta);
      ship.held = false;
    }
  }

  private stand(ship: Airship, delta: number): void {
    const before = ship.wait;
    ship.wait -= delta;
    if (ship.held && ship.wait < CASTING + 0.6) ship.wait = CASTING + 0.6;
    const open = ship.wait > CASTING && ship.wait < DWELL - 0.8;
    if (open && ship.gate === 0) this.onEvent('open', ship);
    if (before > CASTING && ship.wait <= CASTING) this.onEvent('close', ship);
    ship.gate = clamp(ship.gate + ((open ? 1 : -1) * delta) / GATE_TIME, 0, 1);
    if (ship.wait > 0) return;
    ship.wait = 0;
    ship.gate = 0;
    ship.at = 0;
    this.onEvent('depart', ship);
  }

  private fly(ship: Airship, delta: number): void {
    const { length, limit } = this.way;
    const left = length - ship.at;
    let space = left;
    for (const other of this.ships) {
      if (other === ship) continue;
      const gap = wrapIndex(other.at - ship.at, length);
      space = Math.min(space, Math.max(0, gap - GAP));
    }
    const hurries = this.called && !this.rider && this.away(ship) > HURRY.from;
    const n = limit.length;
    const u = (ship.at / length) * n;
    const i = Math.floor(u);
    const calm = lerp(limit[i % n]!, limit[(i + 1) % n]!, u - i);
    const allowed = Math.min(Math.sqrt(2 * BRAKE * space), space * 0.3 + 0.03);
    const goal = Math.min(hurries ? HURRY.speed : calm, allowed);
    const push = hurries ? ACCELERATE * 3 : ACCELERATE;
    const brake = ship.speed > CRUISE + 0.1 ? BRAKE * 5 : BRAKE * 1.6;
    ship.speed = clamp(goal, ship.speed - brake * delta, ship.speed + push * delta);
    ship.at += Math.min(ship.speed * delta, left);
    if (length - ship.at > 0.001) return;
    ship.at = 0;
    ship.speed = 0;
    ship.wait = DWELL;
    this.onEvent('arrive', ship);
  }
}
