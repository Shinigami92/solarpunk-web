import { clamp, smoothstep } from '../random.ts';
import { planStation, type Station } from '../life/stations.ts';
import type { Track, TrackGround, Tram, TramEvent, Trams, Call } from '../life/tram.ts';
import { LINE, STOP } from './layout.ts';

/** Metres between two points of a track, see `sampleTrack`. */
const STEP = 3;
/** Top speed over the sea, and the seconds that the tram needs to reach it and to stop again. */
const SPEED = 84;
const START = 9;
const BRAKE = 15;
const DOOR_TIME = 1.2;
/** Seconds from the first step into the tram until its doors close. */
const PATIENCE = 6;
/** Distance to the goal after a skipped ride. */
const REST = 150;

export const LINE_NAMES = ['Southern Pier', 'Space Elevator'] as const;

export function createSeaTrack(): Track {
  const count = Math.round((LINE.to - LINE.from) / STEP) + 1;
  const length = (count - 1) * STEP;
  return {
    id: 'sea-line',
    x: new Float32Array(count).fill(LINE.x),
    y: new Float32Array(count).fill(LINE.y),
    z: Float32Array.from({ length: count }, (_, i) => LINE.from + i * STEP),
    length,
    stops: [STOP, length - STOP],
    names: LINE_NAMES,
  };
}

/** The platforms at both ends, in the form that rides and models of the city use. */
export function planSeaStations(track: Track): Station[] {
  // Both platforms are parts of wide decks, so they have no ramps.
  const ground = { height: { sample: () => LINE.y + 0.32 } } as unknown as TrackGround;
  return [0, 1].map((index) =>
    planStation(ground, track, 0, [...LINE_NAMES], index, index === 0 ? 1 : -1),
  );
}

/**
 * The only train of the sea line. It waits at the side of the player and leaves when somebody has
 * come in. It has the same shape as the trams of the city, so that their model and their rules for
 * passengers fit.
 */
export class SeaLine {
  readonly tracks: Track[];
  readonly trams: Tram[];
  rider: Tram | undefined;
  call: Call | undefined;
  onEvent: (event: TramEvent, tram: Tram) => void = () => {};
  /** The line runs once the whole city is awake. */
  awake = false;
  /** Distance to somebody who might want to come in. */
  near = Infinity;
  private inside = 0;
  private time = 0;
  /** True after an arrival, until everybody has got off. */
  private arrived = false;

  constructor() {
    const track = createSeaTrack();
    this.tracks = [track];
    this.trams = [
      {
        track,
        direction: 1,
        at: STOP,
        speed: 0,
        wait: 20,
        target: STOP,
        doors: 0,
        side: -1,
        held: false,
      },
    ];
  }

  get tram(): Tram {
    return this.trams[0]!;
  }

  /** As the rules for passengers expect it. */
  get sim(): Trams {
    return this as unknown as Trams;
  }

  get runs(): boolean {
    return this.tram.wait <= 0;
  }

  /** Share of the way to the sea that lies behind the player, from 0 at the city to 1. */
  get share(): number {
    const [from, to] = this.tracks[0]!.stops as [number, number];
    return clamp((this.tram.at - from) / (to - from), 0, 1);
  }

  /** Metres on the way since the departure. */
  private covered(time: number, way: number): number {
    const all = this.duration(way);
    const rest = all - time;
    const start = (t: number): number => (SPEED * t * t) / (2 * START);
    const brake = (t: number): number => (SPEED * t ** 3) / (3 * BRAKE ** 2);
    if (time < START) return start(time);
    if (rest < BRAKE) return way - brake(Math.max(0, rest));
    return start(START) + SPEED * (time - START);
  }

  /** Seconds of the whole way. */
  duration(way: number): number {
    return (way - (SPEED * START) / 2 - (SPEED * BRAKE) / 3) / SPEED + START + BRAKE;
  }

  /** The other end of the line. */
  heading(tram: Tram): number {
    if (tram.wait <= 0) return tram.target;
    const [first, last] = tram.track.stops as [number, number];
    return Math.abs(tram.at - first) < 1 ? last : first;
  }

  leaves(tram: Tram): number {
    return Math.sign(this.heading(tram) - tram.at) || tram.direction;
  }

  nextAt({ stop }: Call): { tram: Tram; metres: number } {
    return { tram: this.tram, metres: Math.abs(this.tram.at - stop) };
  }

  /** Puts the tram to one end at once, with open or closed doors. */
  rest(end: 0 | 1): void {
    const { tram } = this;
    const [first, last] = tram.track.stops as [number, number];
    tram.at = tram.target = end === 0 ? first : last;
    tram.direction = end === 0 ? 1 : -1;
    tram.side = end === 0 ? -1 : 1;
    tram.speed = 0;
    tram.wait = 20;
    this.inside = this.time = 0;
    this.arrived = false;
  }

  /** Jumps to the last metres of the way. */
  skip(): void {
    const { tram } = this;
    if (tram.wait > 0) return;
    const way = Math.abs(tram.target - this.from);
    this.time = Math.max(
      this.time,
      this.duration(way) - Math.cbrt((3 * BRAKE ** 2 * REST) / SPEED),
    );
  }

  private get from(): number {
    const [first, last] = this.tracks[0]!.stops as [number, number];
    return this.tram.target === last ? first : last;
  }

  /** Called by the model of the tram, once per frame. */
  update(delta: number): void {
    const { tram } = this;
    if (delta <= 0) return;
    const before = tram.doors;
    const open = tram.wait > 0 && this.awake && this.near < 34 && tram.wait > DOOR_TIME + 0.4;
    tram.doors = clamp(tram.doors + ((open ? 1 : -1) * delta) / DOOR_TIME, 0, 1);
    if (tram.wait <= 0) {
      this.run(delta);
      return;
    }
    if (before === 0 && tram.doors > 0) this.onEvent('open', tram);
    if (before === 1 && tram.doors < 1) this.onEvent('close', tram);
    tram.speed = 0;
    if (this.rider !== tram) {
      this.inside = 0;
      this.arrived = false;
      tram.wait = 20;
      tram.held = false;
      return;
    }
    if (this.arrived) return;
    if (!tram.held) this.inside += delta;
    tram.held = false;
    tram.wait = Math.max(0.01, PATIENCE - this.inside);
    if (tram.wait > 0.02 || tram.doors > 0) return;
    const goal = this.heading(tram);
    tram.direction = Math.sign(goal - tram.at);
    tram.target = goal;
    tram.wait = this.time = 0;
    this.onEvent('depart', tram);
  }

  private run(delta: number): void {
    const { tram } = this;
    const { from } = this;
    const way = Math.abs(tram.target - from);
    this.time += delta;
    const before = tram.at;
    const done = this.covered(this.time, way);
    tram.at = from + tram.direction * done;
    tram.speed = Math.abs(tram.at - before) / delta;
    if (this.time < this.duration(way)) return;
    const [first] = tram.track.stops as [number, number];
    this.rest(tram.target === first ? 0 : 1);
    this.arrived = this.rider === tram;
    this.onEvent('arrive', tram);
  }

  /** How far the tram is into its way, softly from 0 to 1 and back, for sound and spray. */
  get rush(): number {
    return smoothstep(4, SPEED, this.tram.speed);
  }
}
