import { isMotif, type MotifId } from './postcards.ts';
import { Basins, Shunting, WindRings } from './puzzles.ts';
import {
  DISTRICTS,
  LIGHT_GARDENS,
  SITES,
  type DistrictId,
  type GardenId,
  type SiteId,
} from '../world/plan/layout.ts';
import type { CisternSave } from './cistern.ts';
import type { ElevatorSave } from './harbour.ts';
import { NO_ROOTS, rootSeeds, rootsState, type RootsSave } from './roots.ts';
import { DROPS_PER_SEED, QUICK_DROPS } from './drops.ts';
import { MAIN_LEVELS } from './gardens.ts';
import type { Goals } from './goals.ts';
import { Journey } from './journey.ts';
import { LESSONS, NOTHING, type Gear, type LessonSave, type Since } from './lessons.ts';
import { FIRST_CITY, follow, pointsOf } from './moved.ts';
import type { GardenSave } from './riddles.ts';
import { earnedBy, sourcesOf, type CrystalSource } from './crystals.ts';
import { WISHES, type WishId } from './wishes/index.ts';
import { costOf, cutWith, grow, isSkill, offer, type SkillId } from './skills.ts';

export type Ability = 'sense' | 'updrafts' | 'vines' | 'lifts' | 'tram';

export const ABILITY_OF: Record<SiteId, Ability> = {
  solar: 'sense',
  wind: 'updrafts',
  garden: 'vines',
  water: 'lifts',
  tram: 'tram',
};

/** Seeds that the bud of the old cistern gives. */
const HALL_SEEDS = 3;

const NO_SPROUTS: Sprouts = { seeds: 0, drops: 0 };

const VERSION = 2;
const KEY = 'solarpunk-city';

export interface SaveData {
  version: number;
  /** The first version stored the numbers of seeds and flowers. */
  seeds?: number[];
  hearts?: number[];
  /** Pairs of x and z, so that a save survives a change of the city. */
  places?: { seeds: number[]; hearts: number[] };
  sites: SiteId[];
  /** Sky rings that were flown through. Older saves don't have them. */
  rings?: number[];
  /** Sun drops that were collected. */
  drops?: number[];
  /** Best time in seconds for each ring trail that was flown in one go. */
  best?: [trail: number, seconds: number][];
  /** Hints of the guide that are done. */
  learned?: { glided: number; lifts: number };
  /** Puzzles that were begun. */
  puzzles?: PuzzleState;
  /** Levels that were solved in the light gardens, and the mirrors of the next one. */
  gardens?: Partial<Record<GardenId, GardenSave>>;
  skills?: SkillId[];
  /** Seeds from sun drops before the price of a seed has changed, see `Progress.sprouts`. */
  sprouts?: Sprouts;
  /** Bicycle and glider. Older saves don't have this and own both. */
  gear?: Gear[];
  cards?: string[];
  /** The hall below the water channel. Older saves don't have it. */
  cistern?: CisternSave;
  /** The journey to the end of the tether. Older saves don't have it. */
  elevator?: ElevatorSave;
  /** The living roots below the Solar Lily. Older saves don't have them. */
  roots?: RootsSave;
  /** Neighbours whose wish came true. */
  wishes?: string[];
  lessons?: LessonSave;
  /** The way through the city, see `Journey`. */
  journey?: number[];
  finale: boolean;
  position: [x: number, y: number, z: number, yaw: number] | null;
}

/** Seeds that have grown already, and the drops that they needed. */
export interface Sprouts {
  seeds: number;
  drops: number;
}

export interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** A list of whole numbers from 0 up to a limit, or undefined if it is anything else. */
const positions = (value: unknown, length: number, limit: number): number[] | undefined =>
  Array.isArray(value) &&
  value.length === length &&
  value.every((n) => Number.isInteger(n) && n >= 0 && n < limit)
    ? value
    : undefined;

function puzzleState(value: Partial<PuzzleState> | undefined): PuzzleState | undefined {
  const solar = positions(value?.solar, 4, 8);
  // Older saves hold three clamps and the turbine's head instead of the rings of sails.
  const wind = positions(value?.wind, 3, WindRings.STEPS) ?? [...WindRings.START];
  // Older saves hold the four sluices that were here before the basins.
  const levels = positions(value?.water, 3, 9);
  const water = levels && Basins.valid(levels) ? levels : [Basins.SIZES[0], 0, 0];
  // Older saves hold four switches. Two wagons can't stand on one place, so they start again.
  const yard = new Shunting();
  yard.place(positions(value?.tram, 4, Shunting.TABLE + 1) ?? []);
  const [vine] = positions([value?.vine], 1, 100) ?? [];
  if (!solar || vine === undefined) {
    return undefined;
  }
  return { solar, wind, water, tram: yard.places, vine };
}

const numbers = (value: unknown, limit: number): number[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((n) => Number.isInteger(n) && n >= 0 && n < limit))]
    : [];

function lessonState(value: unknown): LessonSave | undefined {
  const { step, since } = (value ?? {}) as Partial<LessonSave>;
  if (!Number.isInteger(step) || step! < 0 || step! > LESSONS.length) return undefined;
  const count = (key: keyof Since): number => {
    const number = since?.[key];
    return Number.isInteger(number) && number! >= 0 ? number! : 0;
  };
  return {
    step: step!,
    since: {
      seeds: count('seeds'),
      hearts: count('hearts'),
      lifts: count('lifts'),
      rings: count('rings'),
    },
  };
}

function gardenState(value: unknown): GardenSave | undefined {
  const { solved, turns } = (value ?? {}) as Partial<GardenSave>;
  if (!Number.isInteger(solved) || solved! < 0 || solved! > 100) return undefined;
  return { solved: solved!, turns: positions(turns, (turns ?? []).length, 2) ?? [] };
}

function cisternState(value: unknown): CisternSave {
  const { solved, stones } = (value ?? {}) as Partial<CisternSave>;
  // The stones check their numbers themselves.
  return { solved: solved === true, stones: Array.isArray(stones) ? stones : [] };
}

function elevatorState(value: unknown): ElevatorSave {
  const { seen, planted } = (value ?? {}) as Partial<ElevatorSave>;
  return { seen: seen === true, planted: seen === true && planted === true };
}

function sproutState(value: unknown, drops: number): Sprouts {
  const { seeds, drops: used } = (value ?? {}) as Partial<Sprouts>;
  const valid = positions([seeds, used], 2, drops + 1);
  return valid && seeds! * QUICK_DROPS <= used! ? { seeds: seeds!, drops: used! } : NO_SPROUTS;
}

/** How far the puzzles are, as the positions of all their parts. */
export interface PuzzleState {
  solar: number[];
  wind: number[];
  water: number[];
  tram: number[];
  vine: number;
}

/** Everything the player has achieved. It never loses progress and can be saved at any time. */
export class Progress {
  readonly seeds = new Set<number>();
  readonly hearts = new Set<number>();
  readonly sites = new Set<SiteId>();
  readonly rings = new Set<number>();
  readonly drops = new Set<number>();
  readonly best = new Map<number, number>();
  readonly learned = { glided: 0, lifts: 0 };
  finale = false;
  puzzles: PuzzleState | undefined;
  gardens: Partial<Record<GardenId, GardenSave>> = {};
  readonly skills = new Set<SkillId>();
  /** Counted at the old price. A skill can change it, and nobody may lose a seed by that. */
  private sprouts: Sprouts = NO_SPROUTS;
  readonly gear = new Set<Gear>();
  /** Motifs of the postcards that were taken. */
  readonly cards = new Set<MotifId>();
  cistern: CisternSave = { solved: false, stones: [] };
  elevator: ElevatorSave = { seen: false, planted: false };
  roots: RootsSave = NO_ROOTS;
  readonly wishes = new Set<WishId>();
  lessons: LessonSave = { step: 0, since: NOTHING };
  readonly journey = new Journey();
  position: SaveData['position'] = null;
  private readonly goals: Goals;

  constructor(goals: Goals) {
    this.goals = goals;
  }

  /** Seeds in the bag. */
  get carried(): number {
    const gifts = this.thanks + this.cards.size + this.wishes.size;
    const hall = this.cistern.solved ? HALL_SEEDS : 0;
    const deep = rootSeeds(this.roots);
    return this.seeds.size + this.grown + gifts + hall + deep - this.hearts.size;
  }

  /** Sun drops that a seed needs. */
  get dropsPerSeed(): number {
    return this.skills.has('growth') ? QUICK_DROPS : DROPS_PER_SEED;
  }

  /** Seeds that grew from sun drops. */
  get grown(): number {
    const { seeds, drops } = this.sprouts;
    return seeds + Math.floor((this.drops.size - drops) / this.dropsPerSeed);
  }

  /** Seeds that the light gardens gave for riddles beyond the crystals. */
  get thanks(): number {
    return Object.values(this.gardens).reduce(
      (sum, { solved }) => sum + Math.max(0, solved - MAIN_LEVELS),
      0,
    );
  }

  /** Where light crystals come from, and how many of them the player has. */
  get sources(): CrystalSource[] {
    return sourcesOf(this);
  }

  /** All light crystals so far. */
  get earned(): number {
    return earnedBy(this);
  }

  /** Light crystals that were not spent yet. */
  get crystals(): number {
    return this.earned - costOf(this.skills);
  }

  learn(skill: SkillId): boolean {
    if (offer(skill, this.skills, this.crystals) !== 'free') return false;
    this.keepSprouts(() => this.skills.add(skill));
    return true;
  }

  /** Gives a skill back, together with all that grew only from it. Returns what is gone. */
  prune(skill: SkillId): SkillId[] {
    const gone = cutWith(skill, this.skills);
    this.keepSprouts(() => {
      for (const id of gone) this.skills.delete(id);
    });
    return gone;
  }

  /** Seeds stay what they are when their price changes. Only the next ones cost more or less. */
  private keepSprouts(change: () => void): void {
    const { grown: seeds, dropsPerSeed } = this;
    change();
    if (this.dropsPerSeed === dropsPerSeed) return;
    const used = (this.drops.size - this.sprouts.drops) % dropsPerSeed;
    this.sprouts = { seeds, drops: this.drops.size - used };
  }

  /** How far the next one has grown, from 0 to 1. */
  get growth(): number {
    const { dropsPerSeed } = this;
    return ((this.drops.size - this.sprouts.drops) % dropsPerSeed) / dropsPerSeed;
  }

  has(ability: Ability): boolean {
    return [...this.sites].some((site) => ABILITY_OF[site] === ability);
  }

  collect(seed: number): boolean {
    if (this.seeds.has(seed) || !this.goals.seeds[seed]) return false;
    this.seeds.add(seed);
    return true;
  }

  plant(heart: number): boolean {
    if (this.carried < 1 || this.hearts.has(heart) || !this.goals.hearts[heart]) return false;
    this.hearts.add(heart);
    return true;
  }

  restore(site: SiteId): boolean {
    if (this.sites.has(site)) return false;
    this.sites.add(site);
    return true;
  }

  get finaleReady(): boolean {
    return !this.finale && this.sites.size === SITES.length;
  }

  /** Share of blooming hearts, from 0 to 1. */
  bloom(district?: DistrictId): number {
    const hearts = this.goals.hearts.filter((h) => !district || h.district === district);
    return hearts.filter(({ id }) => this.hearts.has(id)).length / (hearts.length || 1);
  }

  get fullDistricts(): DistrictId[] {
    return DISTRICTS.filter(({ id }) => this.bloom(id) === 1).map(({ id }) => id);
  }

  /** Forgets everything. The sets stay the same objects, because the player shares some of them. */
  clear(): void {
    const { seeds, hearts, sites, rings, drops, best, skills, gear, cards, learned } = this;
    for (const all of [seeds, hearts, sites, rings, drops, best, skills, gear, cards]) all.clear();
    learned.glided = learned.lifts = 0;
    this.sprouts = NO_SPROUTS;
    this.finale = false;
    this.puzzles = undefined;
    this.gardens = {};
    this.cistern = { solved: false, stones: [] };
    this.elevator = { seen: false, planted: false };
    this.roots = NO_ROOTS;
    this.wishes.clear();
    this.lessons = { step: 0, since: NOTHING };
    this.journey.clear();
    this.position = null;
  }

  private placesOf(ids: Set<number>, places: readonly { x: number; z: number }[]): number[] {
    return [...ids].flatMap((id) => [Math.round(places[id]!.x), Math.round(places[id]!.z)]);
  }

  save(storage: Storage): boolean {
    const data: SaveData = {
      version: VERSION,
      places: {
        seeds: this.placesOf(this.seeds, this.goals.seeds),
        hearts: this.placesOf(this.hearts, this.goals.hearts),
      },
      sites: [...this.sites],
      rings: [...this.rings],
      drops: [...this.drops],
      best: [...this.best],
      learned: this.learned,
      ...(this.puzzles && { puzzles: this.puzzles }),
      gardens: this.gardens,
      skills: [...this.skills],
      ...(this.sprouts.drops > 0 && { sprouts: this.sprouts }),
      gear: [...this.gear],
      cards: [...this.cards],
      cistern: this.cistern,
      ...(this.elevator.seen && { elevator: this.elevator }),
      roots: this.roots,
      wishes: [...this.wishes],
      lessons: this.lessons,
      journey: this.journey.save(),
      finale: this.finale,
      position: this.position,
    };
    try {
      storage.setItem(KEY, JSON.stringify(data));
      return true;
    } catch {
      // Private windows and full disks may refuse. The game goes on without saving.
      return false;
    }
  }

  /** Reads a save and ignores everything in it that isn't valid. */
  load(storage: Storage): boolean {
    try {
      const data = JSON.parse(storage.getItem(KEY) ?? 'null') as Partial<SaveData> | null;
      if (data?.version !== VERSION && data?.version !== 1) return false;
      const { seeds, hearts } = this.goals;
      const old = data.version === 1;
      const read = (kind: 'seeds' | 'hearts'): ReturnType<typeof pointsOf> => {
        if (!old) return pointsOf(data.places?.[kind]);
        const places = pointsOf(FIRST_CITY[kind]);
        return numbers(data[kind], places.length).map((id) => places[id]!);
      };
      for (const { id } of LIGHT_GARDENS) {
        const garden = gardenState(data.gardens?.[id]);
        if (garden) this.gardens[id] = garden;
      }
      for (const card of Array.isArray(data.cards) ? data.cards : []) {
        if (isMotif(card)) this.cards.add(card);
      }
      this.cistern = cisternState(data.cistern);
      this.elevator = elevatorState(data.elevator);
      this.roots = rootsState(data.roots);
      for (const { id } of WISHES) if (data.wishes?.includes(id)) this.wishes.add(id);
      for (const { id } of SITES) if (data.sites?.includes(id)) this.sites.add(id);
      for (const ring of numbers(data.rings, 1000)) this.rings.add(ring);
      this.finale = data.finale === true && this.sites.size === SITES.length;
      // All that brings crystals is known now. Skills make seeds cheaper, so they come before those.
      const skills: unknown[] = Array.isArray(data.skills) ? data.skills : [];
      for (const skill of grow(skills.filter(isSkill), this.earned)) this.skills.add(skill);
      for (const seed of follow(read('seeds'), seeds)) this.seeds.add(seed);
      for (const drop of numbers(data.drops, 20000)) this.drops.add(drop);
      this.sprouts = sproutState(data.sprouts, this.drops.size);
      for (const heart of follow(read('hearts'), hearts)) {
        if (this.carried > 0) this.hearts.add(heart);
      }
      for (const entry of Array.isArray(data.best) ? data.best : []) {
        if (!Array.isArray(entry)) continue;
        const [trail, seconds] = entry;
        if (Number.isInteger(trail) && Number.isFinite(seconds) && seconds > 0) {
          this.best.set(trail, seconds);
        }
      }
      for (const key of ['glided', 'lifts'] as const) {
        const value = data.learned?.[key];
        if (typeof value === 'number' && Number.isFinite(value)) this.learned[key] = value;
      }
      if (Array.isArray(data.gear)) {
        for (const gear of ['bicycle', 'glider'] as const) {
          if (data.gear.includes(gear)) this.gear.add(gear);
        }
        this.lessons = lessonState(data.lessons) ?? this.lessons;
      } else {
        // Whoever has played before knows everything and keeps bicycle and glider.
        this.gear.add('bicycle').add('glider');
        this.lessons = { step: LESSONS.length, since: NOTHING };
      }
      this.journey.load(data.journey);
      this.puzzles = puzzleState(data.puzzles);
      const { position } = data;
      // In a city that has changed, a house may stand today where the player was.
      const known = new Set(
        [...seeds, ...hearts].map(({ x, z }) => `${Math.round(x)} ${Math.round(z)}`),
      );
      const same = [...read('seeds'), ...read('hearts')].every(({ x, z }) =>
        known.has(`${x} ${z}`),
      );
      if (
        !old &&
        same &&
        Array.isArray(position) &&
        position.length === 4 &&
        position.every(Number.isFinite)
      ) {
        this.position = position;
      }
      return true;
    } catch {
      return false;
    }
  }

  static clear(storage: Storage): void {
    storage.removeItem(KEY);
  }
}
