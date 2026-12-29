import type { Wishes } from '../gameplay/wishes/index.ts';
import type { Weather, WeatherPhase } from '../gameplay/weather.ts';
import type { Scene } from 'three/webgpu';
import type { Bird } from '../world/life/birds.ts';
import type { Courier } from '../world/life/couriers.ts';
import type { Critter } from '../world/life/critters.ts';
import type { SiteId } from '../world/plan/layout.ts';
import type { Vehicle } from '../rendering/life/index.ts';
import type { AudioEngine } from '../audio/engine.ts';
import type { Ride } from '../gameplay/ride.ts';
import type { Voyage } from '../gameplay/voyage.ts';
import type { Cistern } from '../gameplay/cistern.ts';
import type { Harbour } from '../gameplay/harbour.ts';
import type { Roots } from '../gameplay/roots.ts';
import type { Lead } from '../gameplay/lead.ts';
import type { Airline } from '../world/life/airline.ts';
import { planStations } from '../world/life/stations.ts';
import type { Input } from '../player/input.ts';
import type { Director } from '../gameplay/director.ts';
import type { Player } from '../player/player.ts';
import { DISTRICTS, SITES, START } from '../world/plan/layout.ts';
import type { FrameStats } from './bridge.ts';

export interface Viewpoint {
  x: number;
  z: number;
  /** Height above the ground. */
  up: number;
  yaw: number;
  pitch: number;
}

/** Yaw that looks from one place to another. */
export const yawTo = (x: number, z: number, tx: number, tz: number): number =>
  Math.atan2(x - tx, z - tz);

/** Fixed places for screenshots, so that pictures stay comparable between versions. */
export const VIEWPOINTS: Record<string, Viewpoint> = {
  start: { x: START.x, z: START.z, up: 0, yaw: START.yaw, pitch: -0.06 },
  centre: { x: 33, z: -55, up: 0, yaw: yawTo(33, -55, 0, 0), pitch: 0.3 },
  avenue: { x: -150, z: 1, up: 0, yaw: yawTo(-150, 1, 0, 0), pitch: 0.04 },
  canal: { x: -520, z: 312, up: 0, yaw: yawTo(-520, 312, -410, 290), pitch: 0 },
  market: { x: 470, z: 290, up: 0, yaw: yawTo(470, 290, 400, 215), pitch: 0.04 },
  terraces: { x: 372, z: -500, up: 0, yaw: yawTo(372, -500, 455, -640), pitch: 0.08 },
  energy: { x: -400, z: -530, up: 0, yaw: yawTo(-400, -530, -500, -690), pitch: 0.1 },
  wetlands: { x: -210, z: 690, up: 0, yaw: yawTo(-210, 690, -330, 790), pitch: 0 },
  river: { x: -171, z: 84, up: 0, yaw: yawTo(-171, 84, -205, 200), pitch: 0 },
  sea: { x: 60, z: 930, up: 25, yaw: yawTo(60, 930, 330, 4300), pitch: 0.12 },
  /** On a sky terrace between the towers. */
  sky: { x: 120, z: 120, up: 120, yaw: yawTo(120, 120, 0, 0), pitch: 0 },
  above: { x: 420, z: 620, up: 190, yaw: yawTo(420, 620, 0, 0), pitch: -0.3 },
};

export interface DebugHost {
  input: Input;
  player: Player;
  director: Director;
  ride: Ride;
  voyage: Voyage;
  cistern: Cistern;
  harbour: Harbour;
  roots: Roots;
  lead: Lead;
  airline: Airline;
  start(): void;
  ground(x: number, z: number): number;
  stats(): FrameStats;
  settled(): boolean;
  /** Time of day, 0 is a golden afternoon and 1 is blue hour. */
  dusk(value: number): void;
  cut(): void;
  release(): void;
  vehicles: readonly Vehicle[];
  people(): { x: number; y: number; z: number; yaw: number; scale: number }[];
  birds(): readonly Bird[];
  critters(): readonly Critter[];
  couriers(): readonly Courier[];
  audio: AudioEngine;
  wishes: Wishes;
  weather: Weather;
  /** For measurements of single parts of the picture. */
  scene: Scene;
  /** Triangles of the last frame, with all shadows and passes. */
  triangles(): number;
}

export type DebugApi = ReturnType<typeof createDebugApi>;

const wait = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

/** Scripted control for tests. Player actions take the same way as real input. */
export function createDebugApi(host: DebugHost) {
  const { input, player, director } = host;
  const api = {
    scene: host.scene,
    wishes: host.wishes,
    triangles: () => host.triangles(),
    start: () => host.start(),
    teleport(x: number, z: number, up = 0): void {
      player.teleport(x, host.ground(x, z) + up + 0.05, z);
      host.cut();
    },
    /** Puts the player at an exact height, for example on a roof. */
    place(x: number, y: number, z: number): void {
      player.teleport(x, y + 0.05, z);
      host.cut();
    },
    look(yaw: number, pitch = 0): void {
      input.yaw = yaw;
      input.pitch = pitch;
    },
    move(x: number, z: number, sprint = false): void {
      Object.assign(input.script, { moveX: x, moveZ: z, sprint });
    },
    hold(jump: boolean): void {
      input.script.jumpHeld = jump;
    },
    press: (action: Parameters<Input['press']>[0]) => input.press(action),
    view(name: string): void {
      const view = VIEWPOINTS[name] ?? VIEWPOINTS.start!;
      api.teleport(view.x, view.z, view.up);
      api.look(view.yaw, view.pitch);
      api.freeze(view.up > 0);
    },
    /** Holds the player in the air, for pictures from above. */
    frozen: false,
    freeze(on: boolean): void {
      api.frozen = on;
    },
    views: () => Object.keys(VIEWPOINTS),
    places: () => [...DISTRICTS, ...SITES].map(({ id, x, z }) => ({ id, x, z })),
    state: () => ({
      position: { ...player.position },
      velocity: { ...player.velocity },
      mode: player.mode,
      grounded: player.grounded,
      yaw: input.yaw,
      pitch: input.pitch,
    }),
    dusk: (value: number) => host.dusk(value),
    /** Jumps to `clouds`, `rain`, `sun` (with the rainbow), `drying` or `dry`. `still` stops there. */
    weather(phase?: WeatherPhase, still = false): Weather {
      if (phase) host.weather.jump(phase);
      host.weather.still = still;
      return host.weather;
    },
    stats: () => host.stats(),
    /** Positions of everything that can be collected, planted or used. */
    goals: () => ({
      ...director.goals,
      controls: director.controls,
      towers: director.towers,
      rings: director.rings,
      lifts: director.lifts,
    }),
    /** The sound engine, for measurements. */
    audio: host.audio,
    /** Lets the lanterns of the finale rise. */
    lanterns: () => host.release(),
    drops: () => director.drops,
    /** Trams, airships, boats and bicycles. */
    vehicles: () => host.vehicles,
    people: () => host.people(),
    birds: () => host.birds().map(({ x, y, z, species, fold }) => ({ x, y, z, species, fold })),
    couriers: () => structuredClone(host.couriers()),
    critters: () => host.critters().filter(({ scale }) => scale > 0),
    ride: () => host.ride,
    /** Flights with the airships of the sky port, and their timetable. */
    voyage: () => host.voyage,
    airline: () => host.airline,
    /** The old hall below the water channel, its lift and its singing stones. */
    cistern: () => host.cistern,
    /** `harbour().visit('island' | 'climber' | 'sky')` and `line.rest(0 | 1)` for the train. */
    harbour: () => host.harbour,
    /** The hall of living roots below the Solar Lily: `roots().visit()` goes there at once. */
    roots: () => host.roots,
    lead: () => host.lead,
    lessons: () => ({
      current: director.lessons.current?.id,
      progress: director.lessons.progress,
      goal: director.lessonGoal,
    }),
    skipLessons: () => director.skipLessons(),
    stations: () => planStations(director.plan),
    /** Restores a site without its puzzle. */
    solve: (site: SiteId) => director.finish(site),
    /** Puts a seed into a heart from anywhere. */
    plantAt: (id: number) => {
      director.progress.collect(director.progress.seeds.size);
      director.plantAt(director.goals.hearts[id]!);
    },
    /** Plants all hearts of a district. */
    plantAll: (district: string) => {
      for (const { id, district: own } of director.goals.hearts) {
        if (own === district && !director.progress.hearts.has(id)) api.plantAt(id);
      }
    },
    /** Lets an area bloom at once, for pictures. */
    bloom: (x: number, z: number, radius: number) => director.bloom.add(x, z, radius, 0),
    progress: () => ({
      seeds: [...director.progress.seeds],
      hearts: [...director.progress.hearts],
      sites: [...director.progress.sites],
      rings: [...director.progress.rings],
      drops: [...director.progress.drops],
      finale: director.progress.finale,
      prompt: director.prompt,
      vine: director.vine.reached,
    }),
    /** Resolves when all chunks around the player are loaded. */
    async settle(timeout = 20000): Promise<boolean> {
      const end = performance.now() + timeout;
      while (performance.now() < end) {
        if (host.settled()) return true;
        await wait(100);
      }
      return false;
    },
  };
  return api;
}
