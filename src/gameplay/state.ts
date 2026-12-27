import { SITES, type DistrictId, type SiteId } from '../world/plan/layout.ts';
import { DISTRICTS } from '../world/plan/layout.ts';
import { DROPS_PER_SEED } from './drops.ts';
import type { Goals } from './goals.ts';

export type Ability = 'sense' | 'updrafts' | 'vines' | 'lifts' | 'tram';

export const ABILITY_OF: Record<SiteId, Ability> = {
  solar: 'sense',
  wind: 'updrafts',
  garden: 'vines',
  water: 'lifts',
  tram: 'tram',
};

const VERSION = 1;
const KEY = 'solarpunk-city';

export interface SaveData {
  version: number;
  seeds: number[];
  hearts: number[];
  sites: SiteId[];
  /** Sky rings that were flown through. Older saves don't have them. */
  rings?: number[];
  /** Sun drops that were collected. */
  drops?: number[];
  /** Best time in seconds for each ring trail that was flown in one go. */
  best?: [trail: number, seconds: number][];
  /** Hints of the guide that are done. */
  learned?: { glided: number; lifts: number };
  finale: boolean;
  position: [x: number, y: number, z: number, yaw: number] | null;
}

export interface Storage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const numbers = (value: unknown, limit: number): number[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((n) => Number.isInteger(n) && n >= 0 && n < limit))]
    : [];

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
  position: SaveData['position'] = null;
  private readonly goals: Goals;

  constructor(goals: Goals) {
    this.goals = goals;
  }

  /** Seeds in the bag. */
  get carried(): number {
    return this.seeds.size + this.grown - this.hearts.size;
  }

  /** Seeds that grew from sun drops. */
  get grown(): number {
    return Math.floor(this.drops.size / DROPS_PER_SEED);
  }

  /** How far the next one has grown, from 0 to 1. */
  get growth(): number {
    return (this.drops.size % DROPS_PER_SEED) / DROPS_PER_SEED;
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

  save(storage: Storage): boolean {
    const data: SaveData = {
      version: VERSION,
      seeds: [...this.seeds],
      hearts: [...this.hearts],
      sites: [...this.sites],
      rings: [...this.rings],
      drops: [...this.drops],
      best: [...this.best],
      learned: this.learned,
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
      if (data?.version !== VERSION) return false;
      for (const seed of numbers(data.seeds, this.goals.seeds.length)) this.seeds.add(seed);
      for (const drop of numbers(data.drops, 20000)) this.drops.add(drop);
      for (const heart of numbers(data.hearts, this.goals.hearts.length)) {
        if (this.carried > 0) this.hearts.add(heart);
      }
      for (const { id } of SITES) if (data.sites?.includes(id)) this.sites.add(id);
      for (const ring of numbers(data.rings, 1000)) this.rings.add(ring);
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
      this.finale = data.finale === true && this.sites.size === SITES.length;
      const { position } = data;
      if (Array.isArray(position) && position.length === 4 && position.every(Number.isFinite)) {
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
