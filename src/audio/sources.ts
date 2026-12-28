import { clamp } from '../world/random.ts';
import type { AudioState } from './engine.ts';
import { glide, type Mixer, type Place } from './mixer.ts';
import { chordTone, type Chord } from './theory.ts';

export type SourceKind =
  | 'fountain'
  | 'turbine'
  | 'tram'
  | 'birds'
  | 'gulls'
  | 'market'
  | 'windchime';

export interface SourceHandle {
  move(x: number, y: number, z: number): void;
  setLevel(level: number): void;
  remove(): void;
}

interface Kind {
  /** Texture that plays all the time, if there is one. */
  loop?: string;
  gain: number;
  /** Distance in metres with full level, and the one from which nothing is heard. */
  near: number;
  range: number;
  room: number;
}

const KINDS: Record<SourceKind, Kind> = {
  fountain: { loop: 'fountain', gain: 0.3, near: 4, range: 60, room: 0.25 },
  turbine: { loop: 'turbine', gain: 0.4, near: 14, range: 190, room: 0.1 },
  tram: { loop: 'tram', gain: 0.45, near: 6, range: 130, room: 0.3 },
  birds: { gain: 0.14, near: 10, range: 70, room: 0.4 },
  gulls: { gain: 0.13, near: 16, range: 130, room: 0.2 },
  market: { loop: 'voices', gain: 0.17, near: 7, range: 65, room: 0.4 },
  windchime: { gain: 0.11, near: 4, range: 38, room: 0.35 },
};

const MAX_ACTIVE = 8;
const MAX_HRTF = 4;
const SPEED_OF_SOUND = 343;

class Source implements Place {
  x: number;
  y: number;
  z: number;
  level = 1;
  distance = Infinity;
  removed = false;
  readonly kind: SourceKind;
  readonly settings: Kind;
  hrtf = false;
  running = false;
  /** Time since the wish for the other kind of panner came up. */
  undecided = 0;
  wait = 0;
  lastDistance = Infinity;
  doppler = 1;
  buffer: AudioBufferSourceNode | undefined;
  gain: GainNode | undefined;
  panner: PannerNode | undefined;

  constructor(kind: SourceKind, x: number, y: number, z: number) {
    this.kind = kind;
    this.settings = KINDS[kind];
    this.x = x;
    this.y = y;
    this.z = z;
  }
}

/** Sounds with a place in the world. Only the nearest ones play. */
export class Sources {
  private readonly list: Source[] = [];
  private mixer: Mixer | undefined;

  attach(mixer: Mixer): void {
    this.mixer = mixer;
  }

  add(kind: SourceKind, x: number, y: number, z: number): SourceHandle {
    const source = new Source(kind, x, y, z);
    this.list.push(source);
    return {
      move(nx, ny, nz) {
        source.x = nx;
        source.y = ny;
        source.z = nz;
      },
      setLevel(level) {
        source.level = clamp(level, 0, 1);
      },
      remove: () => {
        source.removed = true;
        this.stop(source);
        const index = this.list.indexOf(source);
        if (index >= 0) this.list.splice(index, 1);
      },
    };
  }

  /** Number of playing sources, for the test page. */
  get active(): number {
    return this.list.filter((source) => source.running).length;
  }

  /** Called about fifteen times per second. */
  update(state: AudioState, chord: Chord, delta: number): void {
    const { list, mixer } = this;
    if (!mixer) return;
    for (const source of list) {
      source.distance = Math.hypot(source.x - state.x, source.y - state.y, source.z - state.z);
    }
    // Insertion sort: the order hardly changes, and nothing is allocated.
    for (let i = 1; i < list.length; i++) {
      const item = list[i]!;
      let k = i - 1;
      while (k >= 0 && list[k]!.distance > item.distance) {
        list[k + 1] = list[k]!;
        k--;
      }
      list[k + 1] = item;
    }
    for (let i = 0; i < list.length; i++) {
      const source = list[i]!;
      const { settings } = source;
      const audible = i < MAX_ACTIVE && source.level > 0.01 && source.distance < settings.range;
      if (audible) this.play(source, i < MAX_HRTF, state, chord, delta);
      else if (source.running) this.stop(source);
    }
  }

  private play(
    source: Source,
    hrtf: boolean,
    state: AudioState,
    chord: Chord,
    delta: number,
  ): void {
    const mixer = this.mixer!;
    const { settings, distance } = source;
    if (!source.running) {
      this.start(source, hrtf);
      source.lastDistance = distance;
    }
    if (!settings.loop) {
      this.perform(source, state, chord, delta);
      return;
    }
    if (source.kind === 'market') this.perform(source, state, chord, delta);
    source.undecided = source.hrtf === hrtf ? 0 : source.undecided + delta;
    if (source.undecided > 1.2) {
      this.stop(source);
      this.start(source, hrtf);
    }
    const { panner, gain, buffer } = source;
    if (!panner || !gain || !buffer) return;
    const { now } = mixer;
    // Fades to nothing at the end of the range, so that starting and stopping is never heard.
    const edge = clamp((1 - distance / settings.range) * 3, 0, 1);
    const life = source.kind === 'market' ? source.level * (0.3 + 0.7 * state.bloom) : source.level;
    glide(gain.gain, settings.gain * edge * life, now, 0.1);
    glide(panner.positionX, source.x, now, 0.03);
    glide(panner.positionY, source.y, now, 0.03);
    glide(panner.positionZ, source.z, now, 0.03);
    let rate = 1;
    if (source.kind === 'turbine') rate = 0.5 + 0.55 * source.level;
    if (source.kind === 'tram') {
      const approach = clamp((source.lastDistance - distance) / Math.max(delta, 0.001), -40, 40);
      const doppler = SPEED_OF_SOUND / (SPEED_OF_SOUND - approach * 1.4);
      source.doppler += (doppler - source.doppler) * (1 - Math.exp(-delta / 0.15));
      rate = (0.6 + 0.45 * source.level) * source.doppler;
    }
    source.lastDistance = distance;
    glide(buffer.playbackRate, rate, now, 0.08);
  }

  /** Single calls, chimes and noises of work. */
  private perform(source: Source, state: AudioState, chord: Chord, delta: number): void {
    source.wait -= delta;
    if (source.wait > 0) return;
    const mixer = this.mixer!;
    const { random } = mixer;
    const { settings } = source;
    const gain = settings.gain * source.level;
    const common = { bus: 'ambience', place: source, near: settings.near, priority: 1 } as const;
    if (source.kind === 'windchime') {
      // Gusts let several tubes ring shortly after each other.
      const count = random.int(1, 2 + Math.round(state.wind * 3));
      let at = mixer.now;
      for (let i = 0; i < count; i++) {
        const midi = chordTone(chord, 78, random.int(0, 6));
        const level = gain * random.range(0.35, 1);
        mixer.play({ ...common, name: 'chime', midi, gain: level, at, hrtf: true, room: 0.35 });
        at += random.range(0.09, 0.4);
      }
      source.wait = random.range(1.5, 6) / (0.4 + state.wind);
    } else if (source.kind === 'gulls') {
      const rate = random.range(0.9, 1.1);
      const level = gain * random.range(0.35, 1);
      mixer.play({ ...common, name: 'gull', rate, gain: level, hrtf: true, room: 0.2 });
      source.wait = random.range(2.5, 9) / (1 - state.dusk * 0.7);
    } else if (source.kind === 'birds') {
      const name = random.pick(['bird-sparrow', 'bird-sparrow', 'bird-tit', 'bird-robin']);
      const rate = random.range(0.93, 1.07);
      const level = gain * random.range(0.5, 1);
      mixer.play({ ...common, name, rate, gain: level, hrtf: true, room: 0.4, lowpass: 8000 });
      source.wait = random.range(0.5, 3.8) / (1 - state.dusk * 0.7);
    } else {
      const name = random.pick(['clink', 'clink', 'knock', 'plane']);
      const level = gain * random.range(0.25, 0.55);
      mixer.play({ ...common, name, gain: level, room: 0.4, lowpass: 5000 });
      source.wait = random.range(0.7, 3.5);
    }
  }

  private start(source: Source, hrtf: boolean): void {
    const { context, library, random, buses, roomSend, now } = this.mixer!;
    source.running = true;
    source.hrtf = hrtf;
    source.undecided = 0;
    const { settings } = source;
    if (!settings.loop) {
      source.wait = random.range(0.1, 1.5);
      return;
    }
    const data = library.get(settings.loop)?.[0];
    if (!data) {
      source.running = false;
      return;
    }
    const buffer = context.createBufferSource();
    buffer.buffer = data;
    buffer.loop = true;
    const gain = context.createGain();
    gain.gain.value = 0;
    const panner = context.createPanner();
    panner.panningModel = hrtf ? 'HRTF' : 'equalpower';
    panner.refDistance = settings.near;
    panner.positionX.value = source.x;
    panner.positionY.value = source.y;
    panner.positionZ.value = source.z;
    const send = context.createGain();
    send.gain.value = settings.room;
    buffer.connect(gain).connect(panner).connect(buses.ambience);
    panner.connect(send).connect(roomSend);
    buffer.start(now, random.next() * data.duration);
    source.buffer = buffer;
    source.gain = gain;
    source.panner = panner;
  }

  private stop(source: Source): void {
    source.running = false;
    const { buffer, gain } = source;
    if (!buffer || !gain || !this.mixer) return;
    const { now } = this.mixer;
    gain.gain.cancelScheduledValues(now);
    glide(gain.gain, 0, now, 0.08);
    buffer.stop(now + 0.6);
    source.buffer = undefined;
    source.gain = undefined;
    source.panner = undefined;
  }
}
