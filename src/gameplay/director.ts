import type { Player } from '../player/player.ts';
import { DISTRICTS, SITES, START, type SiteId } from '../world/plan/layout.ts';
import type { CityPlan } from '../world/plan/plan.ts';
import { SpatialHash } from '../world/plan/raster.ts';
import { districtAt } from '../world/plan/streets.ts';
import { DOWNWIND } from '../world/sites/wind.ts';
import { BloomField } from './bloom.ts';
import { ladderTest, wallTest, type Goals, type Heart, type Seed } from './goals.ts';
import { LightChain, Sluices, Switches, VineTrail, WindHead } from './puzzles.ts';
import { objective, type Objective } from './guide.ts';
import { createDrops, type Drop } from './drops.ts';
import { createRings, RINGS_PER_TRAIL, passes, type Ring } from './rings.ts';
import { directionName } from './talk.ts';
import { createTowerLifts, type TowerLift } from './towers.ts';
import { ABILITY_OF, Progress, type Ability, type Storage } from './state.ts';

/** Something the player can use when standing close to it. */
const START_BLOOM = 24;

export interface Control {
  id: string;
  site: SiteId | 'stop' | 'tower';
  index: number;
  x: number;
  y: number;
  z: number;
}

export interface Hint {
  kind: 'seed' | 'heart' | 'lift' | SiteId;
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
  needSeed(): void;
  travel(control: Control): void;
  lift(control: Control): void;
  /** `first` is false for rings that were flown before, `complete` ends a trail. */
  ring(ring: Ring, first: boolean, complete: boolean): void;
  /** A whole trail in one flight. `best` is the old record, if there was one. */
  trail(seconds: number, best: number | undefined): void;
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

const siteOf = (id: SiteId): (typeof SITES)[number] => SITES.find((site) => site.id === id)!;

/** Connects the player's actions with goals, puzzles, abilities and saving. */
export class Director {
  readonly goals: Goals;
  readonly progress: Progress;
  readonly bloom = new BloomField();
  readonly controls: Control[] = [];
  readonly solar = new LightChain();
  readonly wind = new WindHead();
  readonly water = new Sluices();
  readonly tram = new Switches();
  readonly vine: VineTrail;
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
  private readonly player: Player;
  private readonly storage: Storage | undefined;
  private readonly events: Partial<DirectorEvents>;
  private readonly seedCells = new SpatialHash<Seed>(16);
  private readonly heartCells = new SpatialHash<Heart>(16);
  private readonly ringCells = new SpatialHash<Ring>(32);
  /** The trail that is being flown from its first ring on. */
  run: { trail: number; rings: number; seconds: number } | undefined;
  private readonly dropCells = new SpatialHash<Drop>(8);
  private streak = 0;
  private sinceDrop = Infinity;
  private walked = 0;
  private saveTimer = 0;
  private senseTimer = 0;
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
    for (const seed of goals.seeds) this.seedCells.add(seed.x, seed.z, seed);
    for (const heart of goals.hearts) this.heartCells.add(heart.x, heart.z, heart);
    this.towers = createTowerLifts(plan);
    const fromStart = ({ x, z }: { x: number; z: number }): number =>
      Math.hypot(x - START.x, z - START.z);
    const first = goals.hearts.reduce((a, b) => (fromStart(a) < fromStart(b) ? a : b));
    this.rings = createRings(plan, this.towers, first);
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
    for (const id of this.progress.hearts) {
      const heart = this.goals.hearts[id]!;
      this.bloom.add(heart.x, heart.z, undefined, 0);
    }
    this.resumePuzzles();
    for (const id of this.progress.sites) {
      const { x, z } = siteOf(id);
      this.bloom.add(x, z, id === 'garden' ? GARDEN_BLOOM : SITE_BLOOM, 0);
      this.solve(id);
    }
    for (const id of this.progress.rings) {
      const ring = this.rings[id];
      if (ring) this.bloom.add(ring.x, ring.z, RING_BLOOM, 0);
    }
    if (this.progress.finale) this.bloom.add(0, 0, 2600, 0);
    const { seeds, sites, drops, rings } = this.progress;
    return seeds.size + sites.size + drops.size + rings.size > 0;
  }

  /** Puts puzzles that were begun back to where the player left them. */
  private resumePuzzles(): void {
    const { puzzles } = this.progress;
    if (!puzzles) return;
    puzzles.solar.forEach((turn, i) => (this.solar.mirrors[i]!.turn = turn));
    puzzles.clamps.forEach((open, i) => open === 1 && this.wind.open(i));
    this.wind.heading = puzzles.heading;
    puzzles.water.forEach((position, i) => (this.water.gates[i] = position));
    puzzles.tram.forEach((position, i) => (this.tram.points[i] = position));
    // The last blossom has to be touched again, because that is what solves the garden.
    this.vine.reached = Math.min(puzzles.vine, this.vine.count - 1);
  }

  /** Puts the puzzle of a restored site into its solved state. */
  private solve(site: SiteId): void {
    if (site === 'solar') {
      [2, 0, 6, 7].forEach((turn, i) => (this.solar.mirrors[i]!.turn = turn));
    } else if (site === 'wind') {
      [0, 1, 2].forEach((clamp) => this.wind.open(clamp));
      this.wind.heading = this.wind.wind;
    } else if (site === 'garden') this.vine.reached = this.vine.count;
    else if (site === 'water') {
      [1, 0, 1, 1].forEach((position, i) => (this.water.gates[i] = position));
    } else [1, 0, 0, 1].forEach((position, i) => (this.tram.points[i] = position));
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
    ring('water', 4, 15, 0.7);
    ring('tram', 4, 12, 0.3);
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

  step(delta: number, use: boolean, sense: boolean, yaw: number): void {
    const { x, y, z } = this.player.position;
    this.bloom.update(delta);
    this.collectSeeds(x, y, z);
    this.collectDrops(delta, x, y, z);
    this.followVine(x, y, z);
    this.flyRings(delta);
    if (this.player.mode === 'glide') this.progress.learned.glided += delta;
    else this.walked += this.player.groundSpeed * delta;
    if (this.player.mode === 'lift') {
      this.target = undefined;
      this.prompt = '';
    } else {
      this.findTarget(x, y, z);
      if (use) this.use();
    }
    this.senseTimer = Math.max(0, this.senseTimer - delta);
    if (sense && this.progress.has('sense') && this.senseTimer === 0) {
      this.senseTimer = 4;
      const found = this.goals.seeds.filter(
        (seed) =>
          !this.progress.seeds.has(seed.id) && Math.hypot(seed.x - x, seed.z - z) < SENSE_RADIUS,
      );
      this.events.sense?.(found);
    }
    const { id, name } = districtAt(x, z);
    if (id !== this.district) {
      this.district = id;
      this.events.district?.(id, name);
    }
    this.saveTimer += delta;
    if (this.saveTimer > SAVE_INTERVAL) this.save(yaw);
  }

  save(yaw: number): void {
    this.saveTimer = 0;
    const { x, y, z } = this.player.safe;
    this.progress.position = [x, y, z, yaw];
    this.progress.puzzles = {
      solar: this.solar.mirrors.map(({ turn }) => turn),
      clamps: this.wind.clamps.map(Number),
      heading: this.wind.heading,
      water: [...this.water.gates],
      tram: [...this.tram.points],
      vine: this.vine.reached,
    };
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
      if (Math.hypot(drop.x - x, drop.y - y - 1, drop.z - z) > reach) return false;
      const { grown } = progress;
      progress.drops.add(drop.id);
      this.streak = this.sinceDrop < 1.6 ? this.streak + 1 : 0;
      this.sinceDrop = 0;
      this.events.drop?.(drop, this.streak);
      if (progress.grown > grown) this.events.grown?.();
      return false;
    });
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
  private awakeLifts(): { x: number; z: number }[] {
    return this.towers.filter((_, index) => this.liftRuns(index)).map(({ foot }) => foot);
  }

  /** The blossom that continues a vine on its way over the roofs. */
  private get nextBlossom(): { x: number; z: number } | undefined {
    const { reached, solved } = this.vine;
    return reached > 0 && !solved ? this.goals.vine[reached] : undefined;
  }

  /** The next thing worth doing. */
  get objective(): Objective | undefined {
    const { progress } = this;
    const { x, z } = this.player.position;
    const site = SITES.find(
      (s) => !progress.sites.has(s.id) && Math.hypot(s.x - x, s.z - z) < s.radius + 12,
    );
    const blossom = this.nextBlossom;
    const onVine = blossom && Math.hypot(blossom.x - x, blossom.z - z) < 40;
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
      site: site?.id ?? (onVine ? 'garden' : undefined),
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

  private findTarget(x: number, y: number, z: number): void {
    this.target = undefined;
    this.prompt = '';
    let best = USE_RADIUS;
    for (const control of this.controls) {
      const distance = Math.hypot(control.x - x, control.z - z);
      if (distance > best || Math.abs(control.y - y) > 3) continue;
      const prompt = this.describe(control);
      if (!prompt) continue;
      best = distance;
      this.target = control;
      this.prompt = prompt;
    }
    this.heartCells.some(x, z, USE_RADIUS, (heart) => {
      const distance = Math.hypot(heart.x - x, heart.z - z);
      if (distance > best || Math.abs(heart.y - y) > 3 || this.progress.hearts.has(heart.id)) {
        return false;
      }
      best = distance;
      this.target = heart;
      this.prompt = this.progress.carried > 0 ? 'Plant a seed' : 'This stone flower needs a seed';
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
      return this.liftRuns(index) ? 'Take the lift to the sky garden' : 'The lift sleeps';
    }
    if (site === 'stop') return this.progress.has('tram') ? 'Take the tram' : '';
    if (this.progress.sites.has(site)) return '';
    if (site === 'solar') return 'Turn the mirror';
    if (site === 'water') return 'Turn the sluice';
    if (site === 'tram') return 'Throw the switch';
    if (site !== 'wind') return '';
    if (index < 3) return this.wind.clamps[index] ? '' : 'Release the clamp';
    if (!this.wind.free) return 'Three clamps still hold the head';
    const angle = (this.wind.heading / WindHead.STEPS) * Math.PI * 2;
    return `Turn the head. It faces ${directionName(Math.cos(angle), Math.sin(angle))}`;
  }

  private use(): void {
    const { target } = this;
    if (!target) return;
    if (!('site' in target)) {
      this.plantAt(target);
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
    if (site === 'solar') this.solar.turn(index);
    else if (site === 'water') this.water.turn(index);
    else if (site === 'tram') this.tram.turn(index);
    else if (site === 'wind') {
      if (index < 3) this.wind.open(index);
      else this.wind.turn();
    }
    this.events.control?.(target);
    if (this.isSolved(site)) this.finish(site);
    else this.save(this.progress.position?.[3] ?? 0);
  }

  private isSolved(site: SiteId): boolean {
    if (site === 'solar') return this.solar.trace().solved;
    if (site === 'water') return this.water.solved;
    if (site === 'tram') return this.tram.route().solved;
    if (site === 'wind') return this.wind.solved;
    return this.vine.solved;
  }

  plantAt(heart: Heart): void {
    if (!this.progress.plant(heart.id)) {
      this.events.needSeed?.();
      return;
    }
    this.bloom.add(heart.x, heart.z);
    this.events.heart?.(heart);
    if (this.progress.bloom(heart.district) === 1) this.events.districtBloomed?.(heart.district);
    this.save(this.progress.position?.[3] ?? 0);
  }

  finish(site: SiteId): void {
    if (!this.progress.restore(site)) return;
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

  /** What the map needs to know. */
  forMap(): { goals: Goals; progress: Progress; player: { x: number; z: number } } {
    return { goals: this.goals, progress: this.progress, player: this.player.position };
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
      ...SITES.filter(({ id }) => !progress.sites.has(id)).map((site) => {
        const place = (site.id === 'garden' && this.nextBlossom) || site;
        return {
          kind: site.id,
          x: place.x,
          z: place.z,
          distance: Math.hypot(place.x - x, place.z - z),
        };
      }),
    ];
  }
}
