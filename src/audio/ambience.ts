import { clamp } from '../world/random.ts';
import type { AudioState } from './engine.ts';
import { Loop, type Mixer, type Place } from './mixer.ts';

/** What can be heard in a district when it is fully awake. All values from 0 to 1. */
interface District {
  leaves: number;
  roofs: number;
  voices: number;
  insects: number;
  frogs: number;
  work: number;
  cups: number;
  birds: number;
  species: readonly string[];
}

const DISTRICTS: Record<string, District> = {
  centre: {
    leaves: 0.4,
    roofs: 0.8,
    voices: 0.9,
    insects: 0.25,
    frogs: 0,
    work: 0,
    cups: 0.6,
    birds: 0.6,
    species: ['bird-sparrow', 'bird-pigeon', 'bird-blackbird', 'bird-sparrow'],
  },
  canals: {
    leaves: 0.5,
    roofs: 0.6,
    voices: 0.6,
    insects: 0.4,
    frogs: 0.15,
    work: 0,
    cups: 0.4,
    birds: 0.6,
    species: ['bird-blackbird', 'bird-sparrow', 'bird-tit', 'bird-pigeon'],
  },
  terraces: {
    leaves: 1,
    roofs: 0.4,
    voices: 0.25,
    insects: 0.8,
    frogs: 0,
    work: 0,
    cups: 0.1,
    birds: 1,
    species: ['bird-robin', 'bird-blackbird', 'bird-chaffinch', 'bird-tit'],
  },
  market: {
    leaves: 0.3,
    roofs: 0.6,
    voices: 1,
    insects: 0.2,
    frogs: 0,
    work: 1,
    cups: 0.5,
    birds: 0.4,
    species: ['bird-sparrow', 'bird-pigeon', 'bird-sparrow'],
  },
  energy: {
    leaves: 0.7,
    roofs: 0.7,
    voices: 0.08,
    insects: 0.7,
    frogs: 0,
    work: 0.15,
    cups: 0,
    birds: 0.7,
    species: ['bird-chaffinch', 'bird-robin', 'bird-tit'],
  },
  wetlands: {
    leaves: 0.8,
    roofs: 0.2,
    voices: 0.06,
    insects: 1,
    frogs: 1,
    work: 0,
    cups: 0,
    birds: 0.9,
    species: ['bird-robin', 'bird-chaffinch', 'bird-blackbird', 'bird-tit'],
  },
};

const LEVELS = ['leaves', 'roofs', 'voices', 'insects', 'frogs', 'work', 'cups', 'birds'] as const;

/** Someone or something that repeats a phrase a few times from the same place. */
interface Performer extends Place {
  kind: string;
  variant: number;
  left: number;
  wait: number;
  gap: number;
  rate: number;
  gain: number;
}

/** Background of a district. It changes slowly with place, bloom and time of day. */
export class Ambience {
  private readonly mixer: Mixer;
  private readonly leaves: Loop;
  private readonly dry: Loop;
  private readonly whistle: Loop;
  private readonly voices: Loop;
  private readonly others: Loop;
  private readonly insects: Loop;
  private readonly water: Loop;
  private readonly air: Loop;
  private readonly tyres: Loop;
  private readonly freewheel: Loop;
  private readonly waterPanner: PannerNode;
  private readonly now: Record<(typeof LEVELS)[number], number> = {
    leaves: 0,
    roofs: 0.5,
    voices: 0,
    insects: 0,
    frogs: 0,
    work: 0,
    cups: 0,
    birds: 0,
  };
  private readonly performers: Performer[];
  private nextBird = 2;
  private nextFrog = 1;
  private nextWork = 2;
  private nextCup = 3;
  private bloom = 0;
  private time = 0;
  private lastSpeed = 0;
  private coasting = 0;

  constructor(mixer: Mixer) {
    this.mixer = mixer;
    const { ambience, effects } = mixer.buses;
    this.leaves = new Loop(mixer, 'leaves', ambience, 6000);
    this.dry = new Loop(mixer, 'wind-dry', ambience, 1500);
    this.whistle = new Loop(mixer, 'whistle', ambience, 1600, 0.3);
    this.voices = new Loop(mixer, 'voices', ambience, 1200, 0.5);
    this.others = new Loop(mixer, 'voices', ambience, 1200, 0.5);
    this.insects = new Loop(mixer, 'insects', ambience);
    this.air = new Loop(mixer, 'air', effects, 900);
    this.tyres = new Loop(mixer, 'tyres', effects, 900);
    this.freewheel = new Loop(mixer, 'freewheel', effects, 5200, 0.15);
    this.waterPanner = mixer.context.createPanner();
    this.waterPanner.panningModel = 'equalpower';
    this.waterPanner.refDistance = 5;
    this.waterPanner.rolloffFactor = 1.3;
    this.waterPanner.connect(ambience);
    this.water = new Loop(mixer, 'canal', this.waterPanner, 0, 0.12);
    this.performers = Array.from({ length: 5 }, () => ({
      kind: '',
      variant: 0,
      left: 0,
      wait: 0,
      gap: 0,
      rate: 1,
      gain: 0,
      x: 0,
      y: 0,
      z: 0,
    }));
  }

  /** Called about fifteen times per second. */
  update(state: AudioState, delta: number): void {
    const { now } = this;
    const district = DISTRICTS[state.district] ?? DISTRICTS['centre']!;
    const blend = 1 - Math.exp(-delta / 2.2);
    for (const key of LEVELS) now[key] += (district[key] - now[key]) * blend;
    this.bloom += (state.bloom - this.bloom) * (1 - Math.exp(-delta / 1.5));
    const { bloom } = this;
    const { dusk, wind } = state;
    // Slow drift, so that nobody notices that the textures repeat.
    this.time += delta;
    const drift = Math.sin(this.time * 0.11) + Math.sin(this.time * 0.043 + 2);
    const gust = 1 + 0.16 * Math.sin(this.time * 0.19) * Math.sin(this.time * 0.067 + 1);
    const high = clamp(state.height / 40, 0, 1);

    const dryness = (0.55 + 0.45 * now.roofs) * (1 - 0.6 * bloom);
    this.dry.set(
      (0.035 + 0.13 * wind) * dryness * (1 + high * 0.9) * gust,
      0.9 + wind * 0.2 + drift * 0.06,
      900 + wind * 1100,
    );
    const leaves = now.leaves * bloom * (0.06 + 0.24 * wind) * (1 - high * 0.7);
    this.leaves.set(leaves * gust, 0.92 + wind * 0.16 - drift * 0.04, 3200 + wind * 4500);
    const people = now.voices * bloom ** 1.4 * (1 - dusk * 0.35) * (1 - high * 0.75);
    // Two groups at different speeds take turns, so that the crowd doesn't repeat itself.
    const turn = 0.5 + 0.4 * Math.sin(this.time * 0.083);
    this.voices.set(people * 0.13 * Math.sqrt(turn), 1 + drift * 0.02, 1250);
    this.others.set(people * 0.13 * Math.sqrt(1 - turn), 0.91 - drift * 0.02, 1250);
    const whistling = clamp(Math.sin(this.time * 0.37) + Math.sin(this.time * 0.151 + 4), 0, 1);
    this.whistle.set(
      whistling * wind * dryness * 0.09,
      0.94 + drift * 0.11 + wind * 0.1,
      1600,
      0.6,
    );
    this.insects.set(now.insects * bloom * clamp(dusk * 1.6 - 0.35, 0, 1) * (1 - high) * 0.06);
    this.updateWater(state, bloom);
    this.updateMovement(state, delta);
    this.updateLife(state, delta, high);
  }

  private updateWater(state: AudioState, bloom: number): void {
    const distance = Math.max(1, state.waterDistance);
    const near = clamp(1 - distance / 70, 0, 1);
    // Waves of the sea come and go, in canals the water only ripples.
    const swell =
      Math.max(0, Math.sin(this.time * 0.78)) ** 1.5 + 0.35 * Math.sin(this.time * 0.31) ** 2;
    const calm = near * (0.12 + 0.38 * bloom);
    this.water.set(
      calm * (1 - state.surf) + state.surf * (0.1 + 0.75 * swell),
      (0.85 + 0.15 * bloom) * (1 - 0.3 * state.surf * (1 - swell * 0.4)),
    );
    if (near === 0 && state.surf === 0) return;
    const reach = Math.max(2, distance);
    this.waterPanner.positionX.value = state.x + state.waterX * reach;
    this.waterPanner.positionY.value = state.y - state.height - 1;
    this.waterPanner.positionZ.value = state.z + state.waterZ * reach;
  }

  private updateMovement(state: AudioState, delta: number): void {
    const { speed, mode, grounded, carried } = state;
    const fast = clamp(speed / 30, 0, 1.2);
    let air = 0;
    if (mode === 'glide') air = 0.035 + 0.33 * fast ** 1.5;
    else if (!grounded) air = 0.22 * clamp(speed / 30 - 0.25, 0, 1);
    else if (mode === 'ride') air = 0.1 * clamp(speed / 15, 0, 1.3) ** 2;
    // Rising air is a fuller and brighter rush than the wind of the flight.
    this.air.set(
      air + 0.12 * carried,
      0.8 + 0.45 * fast + 0.3 * carried,
      420 + 2600 * fast ** 1.3 + 900 * carried,
      0.16,
    );

    const riding = mode === 'ride' && grounded;
    this.tyres.set(
      riding ? 0.16 * clamp(speed / 12, 0, 1.2) ** 0.8 : 0,
      0.55 + speed / 18,
      700 + speed * 130,
    );
    // Nobody hears the hub while pedalling. It clicks as soon as the bicycle rolls by itself.
    const accelerating = (speed - this.lastSpeed) / Math.max(delta, 0.001) > 0.35;
    this.lastSpeed = speed;
    const target = mode === 'ride' && speed > 0.6 && !accelerating ? 1 : 0;
    this.coasting += (target - this.coasting) * (1 - Math.exp(-delta / 0.18));
    this.freewheel.set(this.coasting * 0.055, clamp(speed / 9, 0.12, 1.9), 5200, 0.08);
  }

  private updateLife(state: AudioState, delta: number, high: number): void {
    const { now, bloom } = this;
    const { random } = this.mixer;
    const { dusk } = state;
    this.nextBird -= delta;
    this.nextFrog -= delta;
    this.nextWork -= delta;
    this.nextCup -= delta;
    const quiet = 1 - high * 0.6;
    if (this.nextBird <= 0) {
      const activity = now.birds * bloom * (1 - dusk * 0.75);
      this.nextBird = random.range(1.6, 5) / Math.max(0.25, activity);
      if (random.chance(activity * 1.4)) {
        const { species } = DISTRICTS[state.district] ?? DISTRICTS['centre']!;
        // In the evening the blackbird is the last one to sing.
        const kind = random.chance(dusk) ? 'bird-blackbird' : random.pick(species);
        const phrases = kind === 'bird-pigeon' ? random.int(1, 2) : random.int(2, 4);
        this.begin(state, kind, phrases, random.range(14, 42), random.range(4, 13), 0.13 * quiet);
      }
    }
    if (this.nextFrog <= 0) {
      this.nextFrog = random.range(0.8, 3.4);
      const activity = now.frogs * bloom * (0.35 + 0.65 * dusk);
      if (random.chance(activity)) {
        this.begin(state, 'frog', random.int(2, 6), random.range(9, 32), 0, 0.13 * quiet);
      }
    }
    if (this.nextWork <= 0) {
      this.nextWork = random.range(3, 8);
      if (random.chance(now.work * bloom * (1 - dusk * 0.7))) {
        const kind = random.pick(['hammer', 'knock', 'plane', 'plane']);
        const strokes = kind === 'plane' ? random.int(3, 6) : random.int(3, 8);
        this.begin(state, kind, strokes, random.range(14, 34), 1.5, 0.11 * quiet);
      }
    }
    if (this.nextCup <= 0) {
      this.nextCup = random.range(2, 7);
      if (random.chance(now.cups * bloom * 0.8)) {
        this.begin(state, 'clink', random.int(1, 2), random.range(10, 24), 1, 0.07 * quiet);
      }
    }
    for (const performer of this.performers) this.perform(performer, delta);
  }

  private begin(
    state: AudioState,
    kind: string,
    left: number,
    distance: number,
    above: number,
    gain: number,
  ): void {
    const performer = this.performers.find((item) => item.left === 0);
    if (!performer) return;
    const { random, library } = this.mixer;
    const angle = random.range(0, Math.PI * 2);
    performer.kind = kind;
    performer.variant = random.int(0, (library.get(kind)?.length ?? 1) - 1);
    performer.left = left;
    performer.wait = 0;
    performer.rate = random.range(0.94, 1.06);
    performer.gain = gain;
    performer.x = state.x + Math.cos(angle) * distance;
    performer.z = state.z + Math.sin(angle) * distance;
    performer.y = state.y - state.height + 1.7 + above;
    performer.gap = kind === 'plane' ? 0.72 : kind === 'hammer' || kind === 'knock' ? 0.52 : 0;
  }

  private perform(performer: Performer, delta: number): void {
    if (performer.left === 0) return;
    performer.wait -= delta;
    if (performer.wait > 0) return;
    const { mixer } = this;
    const { random, library } = mixer;
    const { kind, gap } = performer;
    const buffers = library.get(kind);
    performer.left--;
    if (!buffers) return;
    // Singers mostly repeat their phrase and sometimes answer with another one.
    if (gap > 0 || random.chance(0.3)) performer.variant = random.int(0, buffers.length - 1);
    const length = buffers[performer.variant]!.duration;
    performer.wait = gap > 0 ? gap * random.range(0.93, 1.08) : length + random.range(0.5, 2.6);
    mixer.play({
      name: kind,
      bus: 'ambience',
      variant: performer.variant,
      gain: performer.gain * random.range(0.75, 1.1),
      rate: performer.rate * random.range(0.985, 1.015),
      place: performer,
      near: 14,
      room: 0.4,
      lowpass: kind.startsWith('bird') ? 7500 : 3800,
      priority: 0,
    });
  }
}
