import { describe, expect, it } from 'vitest';
import { peakOf } from '../src/audio/dsp.ts';
import type { AudioState } from '../src/audio/engine.ts';
import type { SoundLibrary } from '../src/audio/library.ts';
import { Mixer, type Shot } from '../src/audio/mixer.ts';
import { Music } from '../src/audio/music.ts';
import { presenceAt, ROOM_SOUNDS, RoomSound, wallsAt } from '../src/audio/rooms.ts';
import { pitchClass } from '../src/audio/theory.ts';
import type { House, HouseKind, Nearby } from '../src/gameplay/indoors.ts';
import { Random } from '../src/world/random.ts';
import { ROOM_NAMES } from '../src/world/rooms/houses.ts';
import { OPEN_LOBBIES } from '../src/world/towers/lobby-list.ts';

const HALLS: ReadonlySet<HouseKind> = new Set(OPEN_LOBBIES.map(({ kind }) => kind));
const KINDS = [...(Object.keys(ROOM_NAMES) as HouseKind[]), ...HALLS];

interface Source {
  from: number;
  to: number;
  loop: boolean;
}

/** Counts its nodes, and knows when each source starts and stops. */
class Context {
  currentTime = 10;
  sampleRate = 8000;
  nodes = 0;
  readonly sources: Source[] = [];

  node = (more: object = {}): unknown => {
    this.nodes++;
    const param = { value: 0, setTargetAtTime() {}, setValueAtTime() {} };
    const parts: Record<string | symbol, unknown> = {
      connect: (to: unknown) => to,
      disconnect() {},
      buffer: null,
      ...more,
    };
    return new Proxy(parts, { get: (all, key) => (key in all ? all[key] : param) });
  };
  createBufferSource = (): unknown => {
    const source: Source = { from: Infinity, to: Infinity, loop: false };
    this.sources.push(source);
    const node = this.node({
      start: (at: number) => (source.from = at),
      stop: (at: number) => (source.to = at),
      addEventListener() {},
    });
    Object.defineProperty(node, 'loop', {
      set(on: boolean) {
        source.loop = on;
      },
    });
    return node;
  };
  createBuffer = (_channels: number, length: number, rate: number): unknown => ({
    duration: length / rate,
    copyToChannel() {},
  });
  createOscillator = (): unknown => this.node({ start() {} });
  createGain = (): unknown => this.node();
  createBiquadFilter = this.createGain;
  createDynamicsCompressor = this.createGain;
  createWaveShaper = this.createGain;
  createConvolver = this.createGain;
  createPanner = this.createGain;
  createStereoPanner = this.createGain;
}

const STEP = 1 / 15;

/** The sounds of the houses with a mixer and music of their own, and a clock that can run fast. */
class World {
  readonly context = new Context();
  readonly shots: Shot[] = [];
  readonly rooms: RoomSound;
  readonly music: Music;
  readonly mixer: Mixer;
  /** Notes of the player in the music house that are not in the harmony of their moment. */
  wrong = 0;
  near: Nearby | undefined;

  constructor() {
    const library = { get: () => [{ duration: 3 }], notesOf: () => [45, 57, 69] };
    const mixer = new Mixer(
      this.context as unknown as BaseAudioContext,
      library as unknown as SoundLibrary,
      new Random(4),
    );
    this.mixer = mixer;
    this.music = new Music(mixer, new Random(5));
    // The score itself is not what is counted here.
    this.music.solo = 'none' as never;
    this.rooms = new RoomSound(mixer, this.music);
    const play = mixer.play.bind(mixer);
    mixer.play = (shot) => {
      this.shots.push(shot);
      if (shot.midi && !this.music.chord.tones.includes(pitchClass(shot.midi))) this.wrong++;
      play(shot);
    };
  }

  enter(kind: HouseKind, inside = 1, door = 4): void {
    const place = { x: 0, y: 0, z: 0 };
    const known = this.near?.house.kind === kind ? this.near.house : undefined;
    const parts = { doorway: place, heart: place, contains: () => true };
    const house = known ?? { kind, hall: HALLS.has(kind), ...parts };
    this.near = { house: house as House, inside, door, open: 1 };
  }

  run(seconds: number): void {
    for (let t = 0; t < seconds; t += STEP) {
      this.context.currentTime += STEP;
      this.music.update();
      this.rooms.update(this.near, { bloom: 1 } as AudioState, STEP);
    }
  }
}

describe('walls', () => {
  it('leave the street as it is for everybody outside', () => {
    expect(wallsAt(undefined)).toEqual({ level: 1, openness: 1 });
    expect(wallsAt({ inside: 0, door: 2 })).toEqual({ level: 1, openness: 1 });
  });

  it.each([
    ['room', false, 0.05, 0.12],
    ['hall', true, 0.1, 0.2],
  ])('hold back more with every step into the %s', (_name, hall, low, high) => {
    let last = wallsAt(undefined, hall);
    for (let i = 0; i <= 65; i++) {
      const next = wallsAt({ inside: Math.min(1, i / 8), door: i / 5 }, hall);
      expect(next.level).toBeLessThanOrEqual(last.level);
      expect(next.openness).toBeLessThanOrEqual(last.openness);
      expect(last.level - next.level).toBeLessThan(0.16);
      last = next;
    }
    // The street never disappears completely, because the door stays open.
    expect(last.level).toBeGreaterThan(low);
    expect(last.level).toBeLessThan(high);
  });

  it('are thinner around a hall, because they are made of glass', () => {
    for (const door of [1, 3, 6, 10]) {
      const [room, hall] = [false, true].map((glass) => wallsAt({ inside: 1, door }, glass));
      expect(hall!.level).toBeGreaterThan(room!.level);
      expect(hall!.openness).toBeGreaterThan(room!.openness);
    }
  });

  it('let a little of the room out to the street, but only close to the door', () => {
    const outside = (door: number): number => presenceAt({ inside: 0, door, open: 1 });
    expect(presenceAt({ inside: 1, door: 5, open: 1 })).toBe(1);
    expect(outside(2)).toBeLessThan(1.2);
    expect(outside(5)).toBeLessThan(0.75);
    expect(outside(2)).toBeGreaterThan(outside(6));
    expect(outside(12)).toBe(0);
    expect(presenceAt({ inside: 0, door: 6, open: 0 })).toBe(0);
  });
});

describe('sounds of the rooms', () => {
  it.each(Object.entries(ROOM_SOUNDS))('%s is clean, and made in small pieces', (name, paint) => {
    const work = paint(new Random(3), 24000);
    let result = work.next();
    let pieces = 1;
    while (!result.done) {
      result = work.next();
      pieces++;
    }
    for (const channels of result.value)
      for (const data of channels) {
        const peak = peakOf(data);
        expect(Number.isFinite(peak)).toBe(true);
        expect(peak).toBeGreaterThan(0.05);
        expect(peak).toBeLessThanOrEqual(0.75);
        const mean = data.reduce((sum, value) => sum + value, 0) / data.length;
        expect(Math.abs(mean)).toBeLessThan(0.002);
        let largest = 0;
        for (let i = 1; i < data.length; i++)
          largest = Math.max(largest, Math.abs(data[i]! - data[i - 1]!));
        // Loops close without a click, and all others begin and end in silence.
        const loops = ['fire', 'wheel', 'simmer'].includes(name);
        expect(Math.abs(data[0]! - data.at(-1)!)).toBeLessThanOrEqual(loops ? largest : 0.001);
        // Long sounds must not hold up a frame.
        expect(pieces).toBeGreaterThan(data.length / 40_000);
      }
  });
});

describe('RoomSound', () => {
  it('costs nothing far from all open houses', () => {
    const { context, rooms } = new World();
    const { nodes } = context;
    for (let i = 0; i < 100; i++) rooms.update(undefined, { bloom: 1 } as AudioState, STEP);
    rooms.silence();
    expect(context.nodes).toBe(nodes);
    expect(context.sources).toHaveLength(0);
  });

  it.each(KINDS)('plays a quiet bed in the %s, and ends it behind the player', (kind) => {
    const world = new World();
    world.enter(kind);
    world.run(150);
    const { shots, context } = world;
    expect(context.sources.length).toBeGreaterThan(2);
    expect(shots.length).toBeGreaterThan(1);
    expect(Math.max(...shots.map(({ gain }) => gain))).toBeLessThan(0.1);
    // They come one by one, never all together.
    for (const { from } of context.sources.filter(({ loop }) => !loop)) {
      const together = context.sources.filter((s) => !s.loop && Math.abs(s.from - from) < 0.01);
      expect(together.length).toBeLessThan(4);
    }
    world.near = undefined;
    world.run(2);
    const count = context.sources.length;
    const now = context.currentTime;
    world.run(60);
    expect(context.sources).toHaveLength(count);
    expect(context.sources.filter(({ loop, to }) => loop && to > now + 1)).toHaveLength(0);
    expect(world.music.level).toBe(1);
  });

  it.each(['music', 'home', 'theatre'] as const)(
    'plays only a few notes in the %s, all of them in the harmony of the music',
    (kind) => {
      const world = new World();
      world.enter(kind);
      world.run(400);
      const notes = world.shots.filter(({ midi }) => midi);
      expect(notes.length).toBeGreaterThan(25);
      expect(notes.length).toBeLessThan(200);
      expect(world.wrong).toBe(0);
    },
  );

  it('hums and plays nothing for those who have turned the music off', () => {
    for (const kind of ['home', 'theatre'] as const) {
      const world = new World();
      world.mixer.setMusic(0);
      world.enter(kind);
      world.run(120);
      expect(world.shots.length).toBeGreaterThan(2);
      expect(world.shots.filter(({ midi }) => midi)).toHaveLength(0);
    }
  });

  it('rings the bell of the school very rarely', () => {
    const world = new World();
    world.enter('school');
    world.run(100);
    const bells = (): number => world.shots.filter(({ name }) => name === 'chime').length;
    expect(bells()).toBe(0);
    world.run(1100);
    expect(bells()).toBeGreaterThan(8);
    expect(bells()).toBeLessThan(33);
  });

  it('tunes the porcelain birds to the music as well', () => {
    const world = new World();
    world.enter('grove');
    const { rooms, shots } = world;
    let wrong = 0;
    const known = new Set<Shot>();
    for (let t = 0; t < 400; t += 1) {
      world.run(1);
      for (const shot of shots) {
        if (known.has(shot) || shot.name !== 'porcelain') continue;
        known.add(shot);
        const midi = 93 + 12 * Math.log2(shot.rate!);
        expect(midi).toBeCloseTo(Math.round(midi), 6);
        // The chord may have changed since the birds began to swing.
        if (!world.music.chord.tones.includes(pitchClass(Math.round(midi)))) wrong++;
      }
    }
    rooms.silence();
    expect(known.size).toBeGreaterThan(40);
    expect(known.size).toBeLessThan(160);
    expect(wrong / known.size).toBeLessThan(0.12);
  });

  it('lets the music of the city step back in a house, and brings it back at the door', () => {
    const world = new World();
    // From here the room is exactly as loud as inside.
    let door = 1;
    while (presenceAt({ inside: 0, door, open: 1 }) > 1) door += 0.001;
    world.enter('cafe', 0, door);
    world.run(5);
    expect(world.music.level).toBe(1);
    world.enter('cafe');
    world.run(1);
    expect(world.music.level).toBeLessThan(0.8);
    world.enter('cafe', 0, 2);
    world.run(1);
    expect(world.music.level).toBe(1);
  });

  it('keeps the time of the clock exactly', () => {
    const world = new World();
    world.enter('library');
    world.run(60);
    const ticks = world.shots.filter(({ name }) => name === 'clock').map(({ at }) => at!);
    expect(ticks.length).toBeGreaterThan(50);
    for (let i = 1; i < ticks.length; i++) expect(ticks[i]! - ticks[i - 1]!).toBeCloseTo(1, 6);
  });

  it('changes the house after the map has taken the player to another one', () => {
    const world = new World();
    world.enter('bakery');
    world.run(10);
    world.enter('library');
    world.run(20);
    expect(world.shots.at(-1)!.name).toMatch(/clock|page/);
    const bakery = world.context.sources.filter(({ loop }) => loop);
    expect(bakery.every(({ to }) => to < world.context.currentTime)).toBe(true);
  });

  it('is silent after the game has started over', () => {
    const world = new World();
    world.enter('workshop');
    world.run(30);
    world.rooms.silence();
    world.near = undefined;
    const { length } = world.shots;
    world.run(30);
    expect(world.shots).toHaveLength(length);
  });
});
