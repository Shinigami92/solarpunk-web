import { MOVES } from '../player/moves.ts';
import type { Player } from '../player/player.ts';
import { DISTRICTS, SITES, START, type SiteId } from '../world/plan/layout.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { SpatialHash } from '../world/plan/raster.ts';
import { districtAt } from '../world/plan/streets.ts';
import { LETTERS, type Letter, type StoryState } from './story.ts';
import { LEVER, LEVER_TURN, TRACK } from '../world/sites/routes.ts';
import { DOWNWIND } from '../world/sites/wind.ts';
import { BloomField } from './bloom.ts';
import { BLOOM_RADIUS, ladderTest, wallTest, type Goals, type Heart, type Seed } from './goals.ts';
import { LightChain, Basins, Shunting, VineTrail, WindRings } from './puzzles.ts';
import type { CisternSave } from './cistern.ts';
import type { RootsSave } from './roots.ts';
import type { ElevatorSave } from './harbour.ts';
import { objective, thoughtsOf, type GoalKind, type Objective } from './guide.ts';
import { solarStep, tramStep, waterStep, windStep } from './hints.ts';
import { createDrops, type Drop } from './drops.ts';
import { createRings, RINGS_PER_TRAIL, passes, type Ring } from './rings.ts';
import { GIFTS, Lessons, NOTHING, type Gear, type LessonId } from './lessons.ts';
import { LightGardens, type Garden } from './riddles.ts';
import type { CrystalSource, SourceId } from './crystals.ts';
import { SeedThrow, type Flight } from './seed-throw.ts';
import { isSkill, type SkillId } from './skills.ts';
import { createTowerLifts, type TowerLift } from './towers.ts';
import { ABILITY_OF, Progress, type Ability, type Storage } from './state.ts';

/** Something the player can use when standing close to it. */
const START_BLOOM = 24;

export interface Control {
  id: string;
  site: SiteId | 'stop' | 'tower' | 'riddle';
  index: number;
  x: number;
  y: number;
  z: number;
}

export interface Hint {
  kind: 'seed' | 'heart' | 'lift' | 'riddle' | SiteId;
  x: number;
  z: number;
  distance: number;
}

export interface DirectorEvents {
  seed(seed: Seed): void;
  heart(heart: Heart): void;
  /** `streak` counts drops that were collected quickly one after the other. */
  drop(drop: Drop, streak: number): void;
  /** Enough drops for a new seed. */
  grown(): void;
  control(control: Control): void;
  solved(site: SiteId, ability: Ability): void;
  district(id: string, name: string): void;
  districtBloomed(id: string): void;
  sense(seeds: Seed[]): void;
  /** The player wants to sense seeds but can't do it yet. */
  numb(): void;
  needSeed(): void;
  travel(control: Control): void;
  lift(control: Control): void;
  /** `first` is false for rings that were flown before, `complete` ends a trail. */
  ring(ring: Ring, first: boolean, complete: boolean): void;
  /** A whole trail in one flight. `best` is the old record, if there was one. */
  trail(seconds: number, best: number | undefined): void;
  /** A mirror of a light garden was turned. `solved` ends the level. */
  mirror(garden: Garden, place: { x: number; z: number }, solved: boolean): void;
  /** A light garden shows a mirror that has to turn. */
  helped(garden: Garden, mirror: number | undefined): void;
  /** The next level of a light garden has appeared. */
  rearranged(garden: Garden): void;
  learned(skill: SkillId): void;
  /** Skills that the player has given back. */
  pruned(skills: SkillId[]): void;
  /** A light crystal for something that was done. `first` is the very first one. */
  crystal(source: CrystalSource, first: boolean): void;
  /** A seed flies to a stone flower. */
  thrown(flight: Flight): void;
  /** The player whistles for a messenger drone. */
  whistle(): void;
  /** Something hangs over a stone flower that should throw the player up. */
  blocked(): void;
  /** A lesson is over. `last` ends all of them. */
  lesson(id: LessonId, last: boolean): void;
  gear(gear: Gear): void;
  letter(letter: Letter): void;
  finale(): void;
}

const COLLECT_RADIUS = 1.9;
const DROP_RADIUS = 1.9;
const USE_RADIUS = 2.6;
const SENSE_RADIUS = 190;
/** Radius that wakes below a sky ring. */
const RING_BLOOM = 48;
const SAVE_INTERVAL = 10;
const SITE_BLOOM = 150;
const GARDEN_BLOOM = 340;
/** Ground that wakes around a light garden with every solved level. */
const RIDDLE_BLOOM = 38;
const WIDE_BLOOM = 1.35;

/** Sun drops that come to somebody who greets people, how many, and seconds between two. */
const GATHER = { reach: 48, height: 14, most: 14, gap: 0.11 } as const;

const siteOf = (id: SiteId): (typeof SITES)[number] => SITES.find((site) => site.id === id)!;

interface Spot {
  x: number;
  y: number;
  z: number;
}

/** Close to the start stands a skyscraper with a stone flower at its foot. */
function schoolOf(
  goals: Goals,
  towers: readonly TowerLift[],
  fromStart: (place: Spot) => number,
): Director['school'] {
  let best: Director['school'] | undefined;
  towers.forEach((tower, index) => {
    if (tower.roof.y - tower.foot.y < 55) return;
    if (best && fromStart(best.tower.foot) < fromStart(tower.foot)) return;
    const heart = goals.hearts.find(
      ({ x, z }) => Math.hypot(x - tower.foot.x, z - tower.foot.z) < BLOOM_RADIUS * 0.55,
    );
    if (heart) best = { tower, index, heart };
  });
  return best!;
}

/** Turns of the big mirrors after which the guide gives away where to begin. */
const MIRROR_PATIENCE = [22] as const;
/** Pours after which the guide gives a thought, and later the first half of the way. */
const POUR_PATIENCE = [12, 26] as const;
const PULL_PATIENCE = [14, 30] as const;
const LEVER_PATIENCE = [30, 64] as const;
const waited = (patience: readonly number[], tries: number): number =>
  patience.filter((limit) => tries > limit).length;

const inWords = (n: number): string => ['none', 'one', 'two', 'three'][n] ?? `${n}`;

/** Connects the player's actions with goals, puzzles, abilities and saving. */
export class Director {
  readonly goals: Goals;
  readonly progress: Progress;
  readonly bloom = new BloomField();
  readonly controls: Control[] = [];
  readonly solar = new LightChain();
  readonly wind = new WindRings();
  readonly water = new Basins();
  readonly tram = new Shunting();
  /** How often the player has asked for help at each riddle. */
  private readonly asked = { solar: 0, wind: 0, water: 0, tram: 0 };
  /** The next step of a riddle in words, until the player has moved something. */
  private nextStep: { site: SiteId; text: string } | undefined;
  readonly vine: VineTrail;
  readonly gardens: LightGardens;
  readonly lessons = new Lessons();
  /** Letters that were found, by their names. */
  private readonly letters = new Set<string>();
  /** The skyscraper of the first flight, with the stone flower at its foot. */
  readonly school: { tower: TowerLift; index: number; heart: Heart };
  /** Columns of rising water at the canals, once the water runs. */
  readonly lifts: { x: number; y: number; z: number; top: number }[] = [];
  /** Glass lifts of the skyscrapers. They run where the city is awake. */
  readonly towers: TowerLift[];
  /** Rings of light between the towers. */
  readonly rings: Ring[];
  readonly drops: Drop[];
  /** Text for the key hint, or an empty string. */
  prompt = '';
  target: Control | Heart | undefined;

  readonly plan: CityPlan;
  /** Height of the ground at the wind turbine. */
  private readonly windGround: number;
  readonly player: Player;
  private readonly storage: Storage | undefined;
  private readonly events: Partial<DirectorEvents>;
  private readonly seedCells = new SpatialHash<Seed>(16);
  private readonly heartCells = new SpatialHash<Heart>(16);
  private readonly ringCells = new SpatialHash<Ring>(32);
  /** The trail that is being flown from its first ring on. */
  run: { trail: number; rings: number; seconds: number } | undefined;
  private readonly dropCells = new SpatialHash<Drop>(8);
  /** Drops that are about to fly to the player, and the time until the next one. */
  private coming: Drop[] = [];
  private nextDrop = 0;
  /** Seeds in the air, and the far stone flower that the player looks at. */
  readonly seedThrow = new SeedThrow();
  private far: Heart | undefined;
  /** Whether nothing solid stands between two places. */
  sees: (from: Spot, to: Spot) => boolean = () => true;
  /** Somebody waits for an answer, so a seed must not fly now. */
  occupied = false;
  /** Crystals of each source that the player knows about. */
  private readonly known = new Map<SourceId, number>();
  private streak = 0;
  private sinceDrop = Infinity;
  private walked = 0;
  private saveTimer = 0;
  private senseTimer = 0;
  private goalTimer = 0;
  /** The one place that the game suggests now. Everything else is up to the player. */
  goal: Spot | undefined;
  private district = '';

  constructor(
    plan: CityPlan,
    goals: Goals,
    player: Player,
    storage: Storage | undefined,
    events: Partial<DirectorEvents>,
  ) {
    this.plan = plan;
    this.goals = goals;
    this.player = player;
    this.storage = storage;
    this.events = events;
    this.progress = new Progress(goals);
    this.vine = new VineTrail(goals.vine.length);
    this.gardens = new LightGardens((x, z) => plan.height.sample(x, z));
    player.skills = this.progress.skills;
    player.gear = this.progress.gear;
    for (const seed of goals.seeds) this.seedCells.add(seed.x, seed.z, seed);
    for (const heart of goals.hearts) this.heartCells.add(heart.x, heart.z, heart);
    this.towers = createTowerLifts(plan);
    const fromStart = ({ x, z }: Spot): number => Math.hypot(x - START.x, z - START.z);
    this.school = schoolOf(goals, this.towers, fromStart);
    this.rings = createRings(plan, this.towers, this.school.tower);
    for (const ring of this.rings) this.ringCells.add(ring.x, ring.z, ring);
    this.drops = createDrops(plan, goals, this.towers);
    for (const drop of this.drops) this.dropCells.add(drop.x, drop.z, drop);
    this.windGround = plan.height.sample(siteOf('wind').x, siteOf('wind').z);
    this.placeControls();
    this.placeLifts();
    // The garden at the start is awake and shows what the whole city can become.
    this.bloom.add(START.x, START.z, START_BLOOM, 0);
    const trellis = ladderTest(goals.trellises);
    const wall = wallTest(plan.lots);
    player.ladder = (x, y, z, yaw) =>
      trellis(x, y, z, yaw) ||
      (this.progress.has('vines') && this.bloom.at(x, z) > 0.3 && wall(x, y, z, yaw) !== undefined);
    player.updraft = (x, y, z) => this.updraftAt(x, y, z);
    player.awake = (x, z) => this.bloom.at(x, z);
  }

  /** Restores a saved game. Returns true when there was one. */
  restore(): boolean {
    if (!this.storage || !this.progress.load(this.storage)) return false;
    this.gardens.restore(this.progress.gardens);
    this.lessons.load(this.progress.lessons);
    this.resumePuzzles();
    for (const id of this.progress.sites) this.solve(id);
    this.wakeAll();
    for (const { id, got } of this.progress.sources) this.known.set(id, got);
    this.findLetters();
    const { seeds, sites, drops, rings } = this.progress;
    const { crystals } = this.gardens;
    // After the lessons there may be a riddle in progress, even if nothing was collected yet.
    return (
      this.lessons.finished || seeds.size + sites.size + drops.size + rings.size + crystals > 0
    );
  }

  /** Paints everything that is awake at once. */
  private wakeAll(): void {
    const { bloom, progress } = this;
    bloom.clear();
    bloom.add(START.x, START.z, START_BLOOM, 0);
    for (const id of progress.hearts) {
      const heart = this.goals.hearts[id]!;
      bloom.add(heart.x, heart.z, this.bloomRadius, 0);
    }
    for (const garden of this.gardens.list) this.wakeGarden(garden, 0);
    for (const id of progress.sites) {
      const { x, z } = siteOf(id);
      bloom.add(x, z, id === 'garden' ? GARDEN_BLOOM : SITE_BLOOM, 0);
    }
    for (const id of progress.rings) {
      const ring = this.rings[id];
      if (ring) bloom.add(ring.x, ring.z, RING_BLOOM, 0);
    }
    if (progress.finale) bloom.add(0, 0, 2600, 0);
  }

  /** Puts the whole city back to sleep, like in a new game. */
  reset(): void {
    if (this.storage) Progress.clear(this.storage);
    this.progress.clear();
    for (const puzzle of [this.solar, this.wind, this.water, this.tram]) puzzle.reset();
    Object.assign(this.asked, { solar: 0, wind: 0, water: 0, tram: 0 });
    this.nextStep = undefined;
    this.vine.reached = 0;
    this.gardens.reset();
    this.lessons.restart(NOTHING);
    this.bloom.clear();
    this.bloom.add(START.x, START.z, START_BLOOM, 0);
    this.letters.clear();
    this.known.clear();
    this.coming = [];
    this.seedThrow.flights.length = 0;
    this.far = undefined;
    this.run = this.target = this.goal = undefined;
    this.prompt = this.district = '';
    this.streak = this.walked = this.saveTimer = this.senseTimer = this.goalTimer = this.yaw = 0;
    this.sinceDrop = Infinity;
  }

  /** Returns the letters that are new. */
  private findLetters(): Letter[] {
    const { progress, gardens, goals } = this;
    const state: StoryState = {
      hearts: progress.hearts.size,
      heartTotal: goals.hearts.length,
      gear: progress.gear,
      sites: progress.sites,
      riddles: Object.fromEntries(gardens.list.map(({ id, solved }) => [id, solved])),
      cistern: progress.cistern.solved,
      elevator: progress.elevator.seen,
      finale: progress.finale,
    };
    const fresh = LETTERS.filter((letter) => !this.letters.has(letter.id) && letter.found(state));
    for (const { id } of fresh) this.letters.add(id);
    return fresh;
  }

  /** Remembers how far the singing stones are. Nothing else happens in the city meanwhile. */
  keepCistern(cistern: CisternSave, yaw: number): void {
    this.progress.cistern = cistern;
    for (const letter of this.findLetters()) this.events.letter?.(letter);
    this.save(yaw);
  }

  keepElevator(elevator: ElevatorSave, yaw: number): void {
    this.progress.elevator = elevator;
    for (const letter of this.findLetters()) this.events.letter?.(letter);
    this.save(yaw);
  }

  /** Remembers how far the light in the living roots is. */
  keepRoots(roots: RootsSave, yaw: number): void {
    this.progress.roots = roots;
    this.save(yaw);
  }

  hasLetter(id: string): boolean {
    return this.letters.has(id);
  }

  /** Radius that a stone flower wakes. */
  get bloomRadius(): number {
    return BLOOM_RADIUS * (this.progress.skills.has('bloom') ? WIDE_BLOOM : 1);
  }

  private wakeGarden({ spec: { x, z }, crystals }: Garden, duration: number): void {
    if (crystals > 0) this.bloom.add(x, z, 24 + crystals * RIDDLE_BLOOM, duration);
  }

  /** Spends light crystals on a skill. */
  learn(id: string): boolean {
    if (!isSkill(id) || !this.progress.learn(id)) return false;
    if (id === 'bloom') {
      for (const heart of this.progress.hearts) {
        const { x, z } = this.goals.hearts[heart]!;
        this.bloom.add(x, z, this.bloomRadius, 6);
      }
    }
    this.events.learned?.(id);
    this.save(this.progress.position?.[3] ?? 0);
    return true;
  }

  /** Gives a skill back, with all that grew from it. The crystals are free again. */
  prune(id: string): boolean {
    if (!isSkill(id)) return false;
    const gone = this.progress.prune(id);
    if (gone.length === 0) return false;
    if (gone.includes('bloom')) this.wakeAll();
    this.events.pruned?.(gone);
    this.save(this.progress.position?.[3] ?? 0);
    return true;
  }

  /** Tells about crystals that have come since the last look. */
  private countCrystals(): void {
    const { sources, earned } = this.progress;
    let before = 0;
    for (const count of this.known.values()) before += count;
    if (earned === before) return;
    for (const source of sources) {
      const had = this.known.get(source.id) ?? 0;
      this.known.set(source.id, source.got);
      if (source.got <= had) continue;
      this.events.crystal?.(source, before === 0);
      before += source.got - had;
    }
  }

  /** Puts puzzles that were begun back to where the player left them. */
  private resumePuzzles(): void {
    const { puzzles } = this.progress;
    if (!puzzles) return;
    puzzles.solar.forEach((turn, i) => (this.solar.mirrors[i]!.turn = turn));
    this.wind.set(puzzles.wind);
    this.water.set(puzzles.water);
    this.tram.place(puzzles.tram);
    // The last blossom has to be touched again, because that is what solves the garden.
    this.vine.reached = Math.min(puzzles.vine, this.vine.count - 1);
  }

  /** Puts the puzzle of a restored site into its solved state. */
  private solve(site: SiteId): void {
    if (site === 'solar') {
      [2, 0, 6, 7].forEach((turn, i) => (this.solar.mirrors[i]!.turn = turn));
    } else if (site === 'wind') {
      this.wind.set(this.wind.rings.map(() => this.wind.wind));
    } else if (site === 'garden') this.vine.reached = this.vine.count;
    else if (site === 'water') this.water.set(Basins.GOAL);
    else this.tram.finish();
  }

  private ground(x: number, z: number): number {
    return this.plan.height.sample(x, z);
  }

  private control(site: Control['site'], index: number, x: number, z: number): void {
    this.controls.push({ id: `${site}-${index}`, site, index, x, z, y: this.ground(x, z) });
  }

  private placeControls(): void {
    const solar = siteOf('solar');
    this.solar.mirrors.forEach(({ x, z }, i) => {
      const place = this.gridPlace(x, z);
      this.control('solar', i, place.x, place.z);
    });
    const ring = (site: SiteId, count: number, radius: number, turn: number, first = 0): void => {
      const { x, z } = siteOf(site);
      for (let i = 0; i < count; i++) {
        const angle = turn + (i / count) * Math.PI * 2;
        this.control(site, first + i, x + Math.cos(angle) * radius, z + Math.sin(angle) * radius);
      }
    };
    ring('wind', 3, solar.radius * 0.75, 0.4);
    ring('wind', 1, 6, 2.2, 3);
    ring('water', 3, 2.05, 0.42);
    ring('tram', 4, LEVER, TRACK(0) + LEVER_TURN);
    for (const { x, z, square } of DISTRICTS) {
      this.control('stop', this.controls.length, x + square * 0.6, z + 4);
    }
    this.towers.forEach(({ foot }, i) => this.control('tower', i, foot.x, foot.z));
  }

  /** World position of a cell of the light chain. */
  gridPlace(x: number, z: number): { x: number; z: number } {
    const site = siteOf('solar');
    const half = (LightChain.SIZE - 1) / 2;
    return { x: site.x + (x - half) * 6.5, z: site.z + (z - half) * 6.5 };
  }

  private placeLifts(): void {
    const { waters, lots, water } = this.plan;
    for (const { kind, line, halfWidth } of waters) {
      if (kind !== 'canal') continue;
      for (let i = 10; i < line.x.length - 10; i += 28) {
        const x = line.x[i]!;
        const z = line.z[i]!;
        if (water.edge.sample(x, z) > -halfWidth * 0.5) continue;
        const near = lots.filter((lot) => lot.floors > 0 && Math.hypot(lot.x - x, lot.z - z) < 26);
        if (near.length === 0) continue;
        const top = Math.max(...near.map((lot) => lot.y + lot.floors * 3.4)) + 5;
        this.lifts.push({ x, y: 0, z, top });
      }
    }
  }

  /** The pale streaks at the wind turbine carry the glider up from the beginning. */
  private windAt(x: number, y: number, z: number): number {
    const site = siteOf('wind');
    const dx = x - site.x;
    const dz = z - site.z;
    const along = Math.abs(dx * Math.cos(DOWNWIND) + dz * Math.sin(DOWNWIND));
    const across = Math.abs(dz * Math.cos(DOWNWIND) - dx * Math.sin(DOWNWIND));
    const above = y - this.windGround;
    if (along > 42 || across > 12 || above > 60 || above < -4) return 0;
    return 9 * (1 - (across / 12) ** 2) * Math.min(1, (42 - along) / 8) * (1 - above / 70);
  }

  private updraftAt(x: number, y: number, z: number): number {
    if (this.progress.has('lifts')) {
      for (const lift of this.lifts) {
        if (y < lift.top && Math.hypot(lift.x - x, lift.z - z) < 2.6) return 12;
      }
    }
    if (this.player.mode !== 'glide') return 0;
    let rise = this.windAt(x, y, z);
    if (!this.progress.has('updrafts')) return rise;
    this.heartCells.some(x, z, 24, (heart) => {
      const distance = Math.hypot(heart.x - x, heart.z - z);
      const above = y - heart.y;
      if (this.progress.hearts.has(heart.id) && distance < 24 && above < 110) {
        rise = Math.max(rise, 9 * (1 - (distance / 24) ** 2) * (1 - above / 130));
      }
      return false;
    });
    return rise;
  }

  step(delta: number, use: boolean, sense: boolean, hint: boolean, yaw: number, pitch = 0): void {
    const { x, y, z } = this.player.position;
    this.teach(delta, yaw);
    this.progress.journey.add(x, z, this.player.mode);
    this.bloom.update(delta);
    this.collectSeeds(x, y, z);
    this.collectDrops(delta, x, y, z);
    this.followVine(x, y, z);
    this.flyRings(delta);
    for (const heart of this.seedThrow.update(delta)) this.plantAt(heart);
    for (const garden of this.gardens.update(delta)) this.events.rearranged?.(garden);
    if (this.player.mode === 'glide') this.progress.learned.glided += delta;
    else this.walked += this.player.groundSpeed * delta;
    if (this.player.mode === 'lift') {
      this.target = undefined;
      this.prompt = '';
    } else {
      this.findTarget(x, y, z, yaw);
      this.far = this.target ? undefined : this.aimAt(yaw, pitch);
      if (this.far) this.prompt = 'Throw a seed';
      if (use) this.use();
    }
    for (const letter of this.findLetters()) this.events.letter?.(letter);
    this.senseTimer = Math.max(0, this.senseTimer - delta);
    this.goalTimer -= delta;
    if (this.goalTimer <= 0) {
      this.goalTimer = 0.2;
      this.goal = this.suggest();
      this.countCrystals();
    }
    const garden = this.gardens.at(x, z, 1.5);
    garden?.think(delta);
    if ((sense || hint) && garden && !garden.over && garden.rest <= 0) {
      garden.help();
      this.events.helped?.(garden, garden.hinted);
    } else if (hint) this.help();
    else if (sense && this.second) this.use(true);
    else if (sense && this.senseTimer === 0) this.feel(x, z);
    const { id, name } = districtAt(x, z);
    if (id !== this.district) {
      this.district = id;
      this.events.district?.(id, name);
    }
    this.saveTimer += delta;
    if (this.saveTimer > SAVE_INTERVAL) this.save(yaw);
  }

  /** The key for the sense also calls a drone, for those who have learned to whistle. */
  private feel(x: number, z: number): void {
    const { progress, goals, events } = this;
    const whistles = progress.skills.has('whistle');
    if (whistles) events.whistle?.();
    if (progress.has('sense')) {
      const reach = SENSE_RADIUS * (progress.skills.has('sense') ? 2 : 1);
      const found = goals.seeds.filter(
        (seed) => !progress.seeds.has(seed.id) && Math.hypot(seed.x - x, seed.z - z) < reach,
      );
      events.sense?.(found);
    } else if (!whistles) {
      events.numb?.();
      return;
    }
    this.senseTimer = 4;
  }

  /** The sleeping stone flower far away that a seed would hit now. */
  private aimAt(yaw: number, pitch: number): Heart | undefined {
    const { progress, seedThrow, goals, player } = this;
    if (!progress.skills.has('throw') || this.occupied || player.mode === 'swim') return undefined;
    // Seeds in the air are still in the bag, until they land.
    if (progress.carried <= seedThrow.flights.length) return undefined;
    return seedThrow.aim(player.position, yaw, pitch, goals.hearts, progress.hearts, this.sees);
  }

  save(yaw: number): void {
    this.saveTimer = 0;
    const { x, y, z } = this.player.safe;
    this.progress.position = [x, y, z, yaw];
    this.progress.puzzles = {
      solar: this.solar.mirrors.map(({ turn }) => turn),
      wind: [...this.wind.rings],
      water: [...this.water.levels],
      tram: this.tram.places,
      vine: this.vine.reached,
    };
    this.progress.gardens = this.gardens.save();
    this.progress.lessons = this.lessons.save();
    if (this.storage) this.progress.save(this.storage);
  }

  private collectSeeds(x: number, y: number, z: number): void {
    // Fast riders and gliders get a larger reach, so that nobody has to slow down.
    const reach = COLLECT_RADIUS + Math.min(this.player.groundSpeed * 0.09, 1.4);
    this.seedCells.some(x, z, reach, (seed) => {
      if (this.progress.seeds.has(seed.id)) return false;
      if (Math.hypot(seed.x - x, seed.z - z) > reach || Math.abs(seed.y - y) > 2.6) return false;
      this.progress.collect(seed.id);
      this.events.seed?.(seed);
      this.save(this.progress.position?.[3] ?? 0);
      return true;
    });
  }

  private collectDrops(delta: number, x: number, y: number, z: number): void {
    const { progress } = this;
    this.sinceDrop += delta;
    const reach = DROP_RADIUS + Math.min(this.player.groundSpeed * 0.06, 0.9);
    this.dropCells.some(x, z, reach, (drop) => {
      if (progress.drops.has(drop.id)) return false;
      if (Math.hypot(drop.x - x, drop.y - y - 1, drop.z - z) <= reach) this.takeDrop(drop);
      return false;
    });
    if (this.coming.length === 0) return;
    this.nextDrop -= delta;
    if (this.nextDrop > 0) return;
    this.nextDrop = GATHER.gap;
    const drop = this.coming.shift()!;
    if (!progress.drops.has(drop.id)) this.takeDrop(drop);
  }

  private takeDrop(drop: Drop): void {
    const { progress } = this;
    const { grown } = progress;
    progress.drops.add(drop.id);
    this.streak = this.sinceDrop < 1.6 ? this.streak + 1 : 0;
    this.sinceDrop = 0;
    this.events.drop?.(drop, this.streak);
    if (progress.grown > grown) this.events.grown?.();
  }

  /** Lets the nearest sun drops fly to the player. Returns how many of them come. */
  gather(): number {
    const { x, y, z } = this.player.position;
    const found: { drop: Drop; far: number }[] = [];
    this.dropCells.some(x, z, GATHER.reach, (drop) => {
      const far = Math.hypot(drop.x - x, drop.z - z);
      const near = far < GATHER.reach && Math.abs(drop.y - y) < GATHER.height;
      if (near && !this.progress.drops.has(drop.id)) found.push({ drop, far });
      return false;
    });
    this.coming = found
      .toSorted((a, b) => a.far - b.far)
      .slice(0, GATHER.most)
      .map(({ drop }) => drop);
    this.nextDrop = 0.5;
    return this.coming.length;
  }

  /** Rings answer only to the glider. Each one pushes a little and wakes what lies below. */
  private flyRings(delta: number): void {
    const { player, progress } = this;
    if (player.mode !== 'glide') {
      this.run = undefined;
      return;
    }
    if (this.run) this.run.seconds += delta;
    const { position, previous } = player;
    this.ringCells.some(position.x, position.z, 12, (ring) => {
      if (!passes(ring, previous, position)) return false;
      player.boost(7);
      player.petalsReady = true;
      const first = !progress.rings.has(ring.id);
      if (first) {
        progress.rings.add(ring.id);
        this.bloom.add(ring.x, ring.z, RING_BLOOM, 3);
      }
      const trail = this.rings.filter((other) => other.trail === ring.trail);
      const complete = first && trail.every(({ id }) => progress.rings.has(id));
      this.events.ring?.(ring, first, complete);
      this.time(ring);
      return true;
    });
  }

  /** Takes the time of a flight through all rings of a trail in their order. */
  private time(ring: Ring): void {
    if (ring.index === 0) this.run = { trail: ring.trail, rings: 0, seconds: 0 };
    const { run, progress } = this;
    if (run?.trail !== ring.trail || run.rings !== ring.index) return;
    run.rings++;
    if (run.rings < RINGS_PER_TRAIL) return;
    const best = progress.best.get(ring.trail);
    if (best === undefined || run.seconds < best) progress.best.set(ring.trail, run.seconds);
    this.run = undefined;
    this.events.trail?.(run.seconds, best);
  }

  /** Feet of the skyscrapers whose lifts have power. */
  private awakeLifts(): Spot[] {
    return this.towers.filter((_, index) => this.liftRuns(index)).map(({ foot }) => foot);
  }

  /** The blossom that continues a vine on its way over the roofs. */
  private get nextBlossom(): Spot | undefined {
    const { reached, solved } = this.vine;
    return reached > 0 && !solved ? this.goals.vine[reached] : undefined;
  }

  /** Whether the player leads the vine over the roofs, also after a fall into the streets below. */
  private get onVine(): boolean {
    const blossom = this.nextBlossom;
    const { x, z } = this.player.position;
    return blossom !== undefined && Math.hypot(blossom.x - x, blossom.z - z) < 90;
  }

  /** The player is at a riddle or on the way of the vine, and needs its task on the screen. */
  get busy(): boolean {
    return this.puzzling || this.onVine;
  }

  /** The sleeping site around a place. */
  private siteAt(x: number, z: number): (typeof SITES)[number] | undefined {
    return SITES.find(
      (s) => !this.progress.sites.has(s.id) && Math.hypot(s.x - x, s.z - z) < s.radius + 12,
    );
  }

  /** How many thoughts each riddle has given, by key or after many tries. */
  private get puzzled(): Record<Exclude<SiteId, 'garden'>, number> {
    const { asked } = this;
    return {
      solar: Math.max(asked.solar, waited(MIRROR_PATIENCE, this.solar.turns)),
      water: Math.max(asked.water, waited(POUR_PATIENCE, this.water.pours)),
      wind: Math.max(asked.wind, waited(PULL_PATIENCE, this.wind.pulls)),
      tram: Math.max(asked.tram, waited(LEVER_PATIENCE, this.tram.pulls)),
    };
  }

  /** The next thing worth doing. */
  get objective(): Objective | undefined {
    const { progress } = this;
    const { x, z } = this.player.position;
    const site = this.siteAt(x, z);
    return objective({
      walked: this.walked,
      seeds: progress.seeds.size,
      hearts: progress.hearts.size,
      carried: progress.carried,
      glided: progress.learned.glided,
      lifts: progress.learned.lifts,
      rings: progress.rings.size,
      sites: progress.sites,
      finale: progress.finale,
      riddles: this.gardens.crystals,
      crystals: progress.crystals,
      site: site?.id ?? (this.onVine ? 'garden' : undefined),
      blossoms: this.goals.vine.length - this.vine.reached,
      climbed: this.vine.reached > 0,
      puzzled: this.puzzled,
      missing: this.wind.missing,
      nextStep: this.nextStep?.site === site?.id ? (this.nextStep?.text ?? '') : '',
      liftReady: this.awakeLifts().length > 0,
    });
  }

  private followVine(x: number, y: number, z: number): void {
    if (this.vine.solved) return;
    const blossom = this.goals.vine[this.vine.reached];
    if (!blossom || Math.hypot(blossom.x - x, blossom.z - z) > 3 || Math.abs(blossom.y - y) > 2.5) {
      return;
    }
    const index = this.vine.reached;
    this.vine.touch(index);
    this.events.control?.({ id: `garden-${index}`, site: 'garden', index, ...blossom });
    if (this.vine.solved) this.finish('garden');
    else this.save(this.progress.position?.[3] ?? 0);
  }

  private findTarget(x: number, y: number, z: number, yaw: number): void {
    this.target = undefined;
    this.prompt = '';
    let best = USE_RADIUS;
    let rank = Infinity;
    for (const control of this.controls) {
      const [dx, dz] = [control.x - x, control.z - z];
      const distance = Math.hypot(dx, dz);
      if (distance > USE_RADIUS || Math.abs(control.y - y) > 3) continue;
      // Where several stand close together, the one in view counts more than the nearest one.
      const facing = -(dx * Math.sin(yaw) + dz * Math.cos(yaw)) / Math.max(distance, 0.3);
      // Nobody means a lever behind their back.
      if (facing < -0.25 && distance > 1) continue;
      const order = distance - facing * 1.6;
      if (order >= rank) continue;
      const prompt = this.describe(control);
      if (!prompt) continue;
      rank = order;
      best = distance;
      this.target = control;
      this.prompt = prompt;
    }
    const garden = this.gardens.at(x, z);
    const mirror = garden && Math.abs(garden.y - y) < 2 ? garden.mirrorAt(x, z, yaw) : undefined;
    if (garden && mirror !== undefined && garden.rest <= 0 && !garden.over) {
      const { link, ...cell } = garden.riddle.mirrors[mirror]!;
      this.target = {
        id: `riddle-${garden.id}-${mirror}`,
        site: 'riddle',
        index: mirror,
        ...garden.place(cell),
        y: garden.y,
      };
      this.prompt = link === undefined ? 'Turn the mirror' : 'Turn the linked mirrors';
    }
    const { hearts, skills, carried } = this.progress;
    const catapult = skills.has('catapult') && this.player.grounded;
    this.heartCells.some(x, z, USE_RADIUS, (heart) => {
      const distance = Math.hypot(heart.x - x, heart.z - z);
      const awake = hearts.has(heart.id);
      if (distance > best || Math.abs(heart.y - y) > 3 || (awake && !catapult)) return false;
      best = distance;
      this.target = heart;
      if (awake) this.prompt = 'Let the flower throw you into the sky';
      else this.prompt = carried > 0 ? 'Plant a seed' : 'This stone flower needs a seed';
      return false;
    });
  }

  /** Whether the lift of a skyscraper has power. */
  liftRuns(index: number): boolean {
    const { foot } = this.towers[index]!;
    return this.bloom.at(foot.x, foot.z) > 0.3;
  }

  private describe({ site, index }: Control): string {
    if (site === 'tower') {
      return this.liftRuns(index)
        ? 'Take the lift to the sky garden'
        : 'The lift sleeps until a flower nearby wakes up';
    }
    if (site === 'stop') return this.progress.has('tram') ? 'Take the tram' : '';
    if (site === 'riddle') return '';
    if (this.progress.sites.has(site)) return '';
    if (site === 'solar') {
      return index === 0 ? 'Turn the mirror' : 'Turn this mirror and the one before it';
    }
    if (site === 'water') return this.describeBasin(index);
    if (site === 'tram') return this.describeWagon(index);
    if (site !== 'wind') return '';
    // The lever at the mast is for everybody who has lost count.
    if (!WindRings.PAIRS[index]) {
      return this.wind.atStart ? '' : 'Turn all rings back to the beginning';
    }
    return `Turn the ${WindRings.pairName(index)} ring`;
  }

  /** What the second key does with the control in front of the player. */
  get second(): string {
    const { target } = this;
    if (!target || !('site' in target) || target.site !== 'wind') return '';
    return WindRings.PAIRS[target.index] ? 'Turn them back' : '';
  }

  /** The player stands at a riddle that is not solved yet. */
  get puzzling(): boolean {
    const { x, y, z } = this.player.position;
    const garden = this.gardens.at(x, z, 1.5);
    if (garden && !garden.over && Math.abs(y - garden.y) < 9) return true;
    return this.siteAt(x, z) !== undefined;
  }

  /** The riddle whose rules are on the screen. */
  private get riddle(): Exclude<SiteId, 'garden'> | undefined {
    const { x, z } = this.player.position;
    const site = this.siteAt(x, z)?.id;
    return site === 'garden' ? undefined : site;
  }

  /** The player asks for help: first the thoughts one after another, then the very next step. */
  private help(): void {
    const { riddle } = this;
    if (!riddle) return;
    const known = this.puzzled[riddle];
    if (known < thoughtsOf(riddle)) {
      this.asked[riddle] = known + 1;
      return;
    }
    const steps = {
      solar: () => solarStep(this.solar),
      wind: () => windStep(this.wind),
      water: () => waterStep(this.water),
      tram: () => tramStep(this.tram),
    };
    this.nextStep = { site: riddle, text: steps[riddle]() };
  }

  private describeBasin(index: number): string {
    const { water } = this;
    const name = `the ${Basins.NAMES[index]} basin`;
    if (water.open === index) return `Close ${name} again`;
    if (water.open === undefined) {
      return water.usable(index)
        ? `Open ${name}`
        : `${name[0]!.toUpperCase()}${name.slice(1)} is empty`;
    }
    return water.usable(index)
      ? `Let the water run into ${name}`
      : `${name[0]!.toUpperCase()}${name.slice(1)} is full`;
  }

  private describeWagon(track: number): string {
    const { tram } = this;
    const wagon = tram.next(track);
    const exit = track === Shunting.EXIT;
    const size = Shunting.SIZES[track]!;
    const room = size - tram.tracks[track]!.length;
    if (wagon === undefined) {
      if (exit) return 'Only the tram stands here. The train belongs behind it';
      return `An empty siding with room for ${size === 1 ? 'one wagon' : `${inWords(size)} wagons`}`;
    }
    const name = `the ${Shunting.NAMES[wagon]} wagon`;
    if (tram.table === undefined) return `Pull ${name} onto the turntable`;
    if (exit) return `Push ${name} onto the track of the tram`;
    if (room === 0) return `Full. This siding only has room for ${inWords(size)}`;
    return `Push ${name} onto this siding, which has room for ${inWords(room)}`;
  }

  /** False when the prompt of a control only explains why nothing happens. */
  get works(): boolean {
    const { target } = this;
    if (!target) return true;
    if (!('site' in target)) {
      return this.progress.carried > 0 || this.progress.hearts.has(target.id);
    }
    if (target.site === 'water') return this.water.usable(target.index);
    if (target.site === 'tram') return this.tram.usable(target.index);
    return target.site !== 'tower' || this.liftRuns(target.index);
  }

  /** `back` is true for the second key. */
  private use(back = false): void {
    const { target, far } = this;
    if (far) {
      const flight = this.seedThrow.throw(this.player.position, far);
      this.events.thrown?.(flight);
      return;
    }
    if (!target) {
      this.player.callPetals();
      return;
    }
    if (!('site' in target)) {
      if (this.progress.hearts.has(target.id)) this.throwUp(target);
      else this.plantAt(target);
      return;
    }
    const { site, index } = target;
    if (site === 'stop') {
      this.events.travel?.(target);
      return;
    }
    if (site === 'tower') {
      if (!this.liftRuns(index)) return;
      const { path, roof, foot } = this.towers[index]!;
      this.player.carry(path, 3 + (roof.y - foot.y) / 26);
      this.progress.learned.lifts++;
      this.events.lift?.(target);
      return;
    }
    if (site === 'riddle') {
      this.turnMirror(target);
      return;
    }
    if (site === 'solar') this.solar.turn(index);
    else if (site === 'water') {
      if (!this.water.use(index)) return;
    } else if (site === 'tram') {
      if (!this.tram.use(index)) return;
    } else if (site === 'wind') {
      if (index < 3) this.wind.pull(index, back);
      else this.wind.restart();
    }
    this.nextStep = undefined;
    this.events.control?.(target);
    if (this.isSolved(site)) this.finish(site);
    else this.save(this.progress.position?.[3] ?? 0);
  }

  /** A blooming stone flower throws the player into the air. */
  private throwUp(flower: Heart): void {
    const { player } = this;
    const { height, least } = MOVES.catapult;
    const room = player.headroom(height + 4) - 4;
    if (room < least) {
      this.events.blocked?.();
      return;
    }
    player.launch(room, flower);
  }

  private turnMirror({ index, x, z }: Control): void {
    const garden = this.gardens.at(x, z)!;
    const solved = garden.turn(index);
    this.progress.gardens = this.gardens.save();
    if (solved) this.wakeGarden(garden, 6);
    this.events.mirror?.(garden, { x, z }, solved);
    this.save(this.progress.position?.[3] ?? 0);
  }

  private isSolved(site: SiteId): boolean {
    if (site === 'solar') return this.solar.trace().solved;
    if (site === 'water') return this.water.solved;
    if (site === 'tram') return this.tram.solved;
    if (site === 'wind') return this.wind.solved;
    return this.vine.solved;
  }

  plantAt(heart: Heart): void {
    if (!this.progress.plant(heart.id)) {
      this.events.needSeed?.();
      return;
    }
    this.bloom.add(heart.x, heart.z, this.bloomRadius);
    this.events.heart?.(heart);
    if (this.progress.bloom(heart.district) === 1) this.events.districtBloomed?.(heart.district);
    this.save(this.progress.position?.[3] ?? 0);
  }

  finish(site: SiteId): void {
    if (!this.progress.restore(site)) return;
    if (site === 'tram') this.tram.finish();
    const { x, z } = siteOf(site);
    // The vine of the garden greens the whole centre.
    this.bloom.add(x, z, site === 'garden' ? GARDEN_BLOOM : SITE_BLOOM, 7);
    this.events.solved?.(site, ABILITY_OF[site]);
    if (this.progress.finaleReady) {
      this.progress.finale = true;
      this.bloom.add(0, 0, 2600, 40);
      this.events.finale?.();
    }
    this.save(this.progress.position?.[3] ?? 0);
  }

  private yaw = 0;
  private lowest = 0;

  /** Watches what the player does and goes on to the next lesson. */
  private teach(delta: number, yaw: number): void {
    const { lessons, player, progress } = this;
    const turn = Math.abs(Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)));
    this.yaw = yaw;
    if (lessons.finished) return;
    const { practice, since } = lessons;
    if (delta > 0 && turn < 1) practice.turned += turn;
    const moved = player.groundSpeed * delta;
    if (player.mode === 'walk') {
      practice.walked += moved;
      if (player.groundSpeed > 5.4) practice.ran += moved;
    } else if (player.mode === 'ride') practice.ridden += moved;
    if (player.mode === 'glide') {
      const { y } = player.position;
      practice.glided += delta;
      const { id } = lessons.current!;
      const speed = Math.hypot(player.groundSpeed, player.velocity.y);
      if (id === 'dive') practice.speed = Math.max(practice.speed, speed);
      this.lowest = id === 'climb' ? Math.min(this.lowest, y) : y;
      if (id === 'climb') practice.rose = Math.max(practice.rose, y - this.lowest);
    }
    practice.jumps = player.jumps - this.jumpsBefore;
    practice.seeds = progress.seeds.size - since.seeds;
    practice.hearts = progress.hearts.size - since.hearts;
    practice.lifts = progress.learned.lifts - since.lifts;
    practice.rings = progress.rings.size - since.rings;
    practice.carried = progress.carried;
    if (lessons.current!.id === 'next' || lessons.current!.id === 'tower') {
      practice.awake = this.awakeLifts().length > 0;
    }
    // The wing lies at the end of the lift.
    if (lessons.current!.id === 'lift' && player.mode === 'lift') return;
    const over = lessons.update(delta, player.mode === 'glide');
    if (!over) return;
    const gift = lessons.current && GIFTS[lessons.current.id];
    if (gift) this.give(gift);
    this.events.lesson?.(over.id, lessons.finished);
    this.save(yaw);
  }

  private jumpsBefore = 0;

  give(gear: Gear): void {
    if (this.progress.gear.has(gear)) return;
    this.progress.gear.add(gear);
    this.events.gear?.(gear);
  }

  /** Ends the lessons. Whoever does that knows how to ride and to fly. */
  skipLessons(): void {
    this.lessons.skip();
    this.progress.gear.add('bicycle').add('glider');
    // The letter next to the wing is in the menu, but it doesn't interrupt anybody in a hurry.
    this.findLetters();
    this.save(this.progress.position?.[3] ?? 0);
  }

  repeatLessons(): void {
    const { seeds, hearts, rings, learned } = this.progress;
    this.jumpsBefore = this.player.jumps;
    this.lessons.restart({
      seeds: seeds.size,
      hearts: hearts.size,
      lifts: learned.lifts,
      rings: rings.size,
    });
  }

  /** The place that the current lesson is about. */
  get lessonGoal(): { x: number; y: number; z: number } | undefined {
    const { lessons, progress, goals, school } = this;
    const { x, z } = this.player.position;
    const nearest = <T extends { x: number; y: number; z: number }>(
      items: readonly T[],
      from: { x: number; z: number } = { x, z },
    ): T | undefined => {
      const far = (item: T): number => Math.hypot(item.x - from.x, item.z - from.z);
      return items.length > 0 ? items.reduce((a, b) => (far(a) < far(b) ? a : b)) : undefined;
    };
    const seeds = goals.seeds.filter(({ id }) => !progress.seeds.has(id));
    const hearts = goals.hearts.filter(({ id }) => !progress.hearts.has(id));
    switch (lessons.current?.id) {
      case 'walk':
      case 'run':
      case 'seed':
      case 'plant': {
        // The first seed and flower lie at the start, even if somebody runs far away from there.
        const items = progress.carried > 0 ? hearts : seeds;
        return nearest(items, progress.hearts.size === 0 ? START : undefined);
      }
      case 'ride':
      // The mark stays while the player looks at the map.
      case 'map':
      case 'next': {
        // Only seeds on the ground, because the wing comes later.
        const low = seeds.filter((seed) => seed.y - this.plan.height.sample(seed.x, seed.z) < 1);
        return nearest(low, school.heart);
      }
      case 'tower': {
        if (progress.carried === 0) return nearest(seeds);
        return progress.hearts.has(school.heart.id) ? undefined : school.heart;
      }
      case 'lift': {
        return nearest(this.awakeLifts());
      }
      case 'fly':
      case 'dive':
      case 'climb':
      case 'ring': {
        return nearest(this.flights());
      }
      default: {
        return undefined;
      }
    }
  }

  /** Whether a lesson of the air waits for somebody who is down on the ground. */
  get landed(): boolean {
    const { id } = this.lessons.current ?? {};
    if (id !== 'fly' && id !== 'dive' && id !== 'climb' && id !== 'ring') return false;
    const { mode, position } = this.player;
    const { x, y, z } = position;
    return mode !== 'glide' && mode !== 'lift' && y - this.plan.height.sample(x, z) <= 20;
  }

  /** Rings that can be reached from here. On the ground, the lift is the way back up. */
  private flights(): Spot[] {
    const { x, y, z } = this.player.position;
    const flying = this.player.mode === 'glide';
    if (this.landed) return this.awakeLifts();
    const open = this.rings.filter(
      (ring) =>
        !this.progress.rings.has(ring.id) && ring.y < y + (flying ? 3 : 8) && ring.y > y - 60,
    );
    if (!flying) return open;
    // Nobody turns around for a missed ring, because that costs too much height.
    const { x: vx, z: vz } = this.player.velocity;
    const ahead = open.filter((ring) => (ring.x - x) * vx + (ring.z - z) * vz > 0);
    return ahead.length > 0 ? ahead : open;
  }

  private placesFor(kind: GoalKind): Spot[] {
    const { progress, goals } = this;
    switch (kind) {
      case 'seed': {
        return goals.seeds.filter(({ id }) => !progress.seeds.has(id));
      }
      case 'heart': {
        return goals.hearts.filter(({ id }) => !progress.hearts.has(id));
      }
      case 'lift': {
        return this.awakeLifts();
      }
      case 'ring': {
        return this.flights();
      }
      case 'riddle': {
        return this.gardens.list
          .filter(({ done }) => !done)
          .map(({ spec, y }) => ({ x: spec.x, y, z: spec.z }));
      }
      case 'blossom': {
        const next = this.nextBlossom ?? goals.vine[0];
        return next ? [next] : [];
      }
      default: {
        return SITES.filter(({ id }) => !progress.sites.has(id)).map(({ x, z }) => ({
          x,
          y: this.ground(x, z),
          z,
        }));
      }
    }
  }

  private suggest(): Spot | undefined {
    if (!this.lessons.finished) return this.lessonGoal;
    const kind = this.objective?.goal;
    if (!kind) return undefined;
    const { x, z } = this.player.position;
    const far = (spot: Spot): number => Math.hypot(spot.x - x, spot.z - z);
    const places = this.placesFor(kind);
    if (places.length === 0) return undefined;
    const best = places.reduce((a, b) => (far(a) < far(b) ? a : b));
    // The mark doesn't jump to and fro between two places that are about as far away.
    const last = places.find((spot) => spot.x === this.goal?.x && spot.z === this.goal.z);
    return last && far(last) < far(best) * 1.4 + 8 ? last : best;
  }

  /** What the map needs to know. */
  /** For the map, while the player is below the city. */
  entrance: { x: number; z: number } | undefined;

  forMap(): {
    goals: Goals;
    progress: Progress;
    player: { x: number; z: number };
    goal: Spot | undefined;
  } {
    const { goals, progress, goal } = this;
    return { goals, progress, player: this.entrance ?? this.player.position, goal };
  }

  /** The goals that the compass shows: something to do now, and the next site. */
  hints(): Hint[] {
    const { x, z } = this.player.position;
    const nearest = <T extends { x: number; z: number }>(
      kind: Hint['kind'],
      items: readonly T[],
    ): Hint[] => {
      let best: Hint | undefined;
      for (const item of items) {
        const distance = Math.hypot(item.x - x, item.z - z);
        if (!best || distance < best.distance) best = { kind, x: item.x, z: item.z, distance };
      }
      return best ? [best] : [];
    };
    const { progress, goals } = this;
    const sites = SITES.filter(({ id }) => !progress.sites.has(id))
      .map((site) => {
        const place = (site.id === 'garden' && this.nextBlossom) || site;
        const distance = Math.hypot(place.x - x, place.z - z);
        return { kind: site.id, x: place.x, z: place.z, distance };
      })
      .toSorted((a, b) => a.distance - b.distance);
    return [
      ...nearest(
        'seed',
        goals.seeds.filter((seed) => !progress.seeds.has(seed.id)),
      ),
      ...(progress.carried > 0
        ? nearest(
            'heart',
            goals.hearts.filter((heart) => !progress.hearts.has(heart.id)),
          )
        : []),
      // The first ride to a sky garden is worth a hint.
      ...(progress.learned.lifts === 0 && progress.hearts.size > 0
        ? nearest('lift', this.awakeLifts())
        : []),
      // Riddles come later, so that they don't compete with the first steps.
      ...(progress.hearts.size > 1
        ? nearest(
            'riddle',
            this.gardens.list.filter(({ done }) => !done).map(({ spec }) => spec),
          )
        : []),
      // Two are enough to choose from, until the player knows what a site is.
      ...(progress.sites.size === 0 ? sites.slice(0, 2) : sites),
    ];
  }
}
