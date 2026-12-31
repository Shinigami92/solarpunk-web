import { clamp, Random, smoothstep } from '../world/random.ts';
import type { SoundLibrary } from './library.ts';
import { VoiceLimiter } from './voices.ts';

/** `rooms` is for what sounds inside of houses. The walls keep it away from the ambience outside. */
export type Bus = 'music' | 'ambience' | 'rooms' | 'effects' | 'cues';

export interface Shot {
  name: string;
  bus: Bus;
  gain: number;
  /** Start in seconds of the context. Defaults to now. */
  at?: number;
  /** Pitch for instruments. */
  midi?: number;
  /** Speed for all other sounds. */
  rate?: number;
  variant?: number;
  /** From -1 (left) to 1 (right). Ignored when there is a place. */
  pan?: number;
  place?: Place | undefined;
  /** Distance in metres up to which a placed sound keeps its full level. */
  near?: number;
  /** Uses the shape of the head for the direction. More expensive. */
  hrtf?: boolean;
  /** Share that goes to the room around the listener and to the hall of the music. */
  room?: number;
  hall?: number;
  lowpass?: number;
  /** Envelope in seconds, for sounds that hold a tone. */
  attack?: number;
  hold?: number;
  release?: number;
  /** Depth of a delayed vibrato in cents. */
  vibrato?: number;
  /** More important sounds replace others when there are too many. */
  priority?: number;
  /** Target of the dry signal, when it isn't the bus itself. */
  output?: AudioNode;
}

export interface Place {
  x: number;
  y: number;
  z: number;
}

interface Voice {
  source: AudioBufferSourceNode;
  gain: GainNode;
  end: number;
}

/**
 * A filter forgets its state when a sound to one side joins sounds from the middle, or leaves them,
 * because the number of channels changes. That is a click, so shared filters always have two.
 */
export function alwaysStereo<T extends AudioNode>(node: T): T {
  node.channelCount = 2;
  node.channelCountMode = 'explicit';
  return node;
}

/** High enough to let everything pass. */
const OPEN_EARS = 20000;

const ROOMS = ['lane', 'square', 'field'] as const;

/** Sets a parameter without a jump, and only when it changes. */
export function glide(param: AudioParam, value: number, now: number, time: number): void {
  param.setTargetAtTime(value, now, time);
}

/** Curve that is straight up to 0.8 and then bends, so that the output never reaches 1. */
function softLimit(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(4097);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    const size = Math.abs(x);
    const bent = size < 0.8 ? size : 0.8 + 0.17 * Math.tanh((size - 0.8) / 0.17);
    curve[i] = Math.sign(x) * bent;
  }
  return curve;
}

/** Buses, rooms and the output stage, and the one place where sounds are started. */
export class Mixer {
  readonly context: BaseAudioContext;
  readonly library: SoundLibrary;
  readonly buses: Record<Bus, GainNode>;
  readonly roomSend: GainNode;
  readonly hallSend: GainNode;
  readonly random: Random;
  private readonly limiter = new VoiceLimiter(56);
  private readonly voices: (Voice | undefined)[] = [];
  /** All that has not ended yet. A slot only knows the last of the sounds planned for it. */
  private readonly alive = new Set<Voice>();
  private readonly output: GainNode;
  private readonly fader: GainNode;
  /** Takes the bright tones away while the listener is below water. */
  private readonly ears: BiquadFilterNode;
  /** The hall for the music is separate, so that cues can push the music back completely. */
  readonly musicHall: GainNode;
  private readonly musicDuck: GainNode;
  /** Set by the player, for the music and for its hall. */
  private readonly musicLevels: GainNode[];
  private readonly ambienceDucks: GainNode[];
  /** Walls between the listener and the street. They hold back its bright tones above all. */
  private readonly wall: BiquadFilterNode;
  private readonly wallLevel: GainNode;
  /**
   * Set close to open houses: the way for effects from the other side of the wall, or nothing for
   * all others.
   */
  beyond: ((place: Place) => AudioNode | undefined) | undefined;
  /** For tunes that somebody plays or hums in a room, outside of the music itself. */
  musicVolume = 1;
  private readonly rooms: {
    gain: GainNode;
    name: string;
    convolver: ConvolverNode;
    open: boolean;
  }[];
  private readonly hall: ConvolverNode;
  private readonly roomInput: BiquadFilterNode;
  private readonly vibrato: OscillatorNode;
  private readonly lastVariant = new Map<string, number>();
  private lastOpenness = -1;

  constructor(context: BaseAudioContext, library: SoundLibrary, random: Random) {
    this.context = context;
    this.library = library;
    this.random = random;
    this.output = context.createGain();
    this.fader = context.createGain();
    this.ears = context.createBiquadFilter();
    this.ears.frequency.value = OPEN_EARS;
    this.ears.Q.value = 0.3;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 9;
    limiter.ratio.value = 14;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.18;
    // The node raises its output by itself, which has to be taken back.
    const trim = context.createGain();
    trim.gain.value = 0.72;
    const safety = context.createWaveShaper();
    safety.curve = softLimit();
    this.output
      .connect(this.ears)
      .connect(this.fader)
      .connect(limiter)
      .connect(trim)
      .connect(safety);
    safety.connect(context.destination);

    const gain = (value: number, target: AudioNode): GainNode => {
      const node = context.createGain();
      node.gain.value = value;
      node.connect(target);
      return node;
    };
    const musicLevel = gain(1, this.output);
    this.musicDuck = gain(1, musicLevel);
    this.wallLevel = gain(1, this.output);
    this.wall = context.createBiquadFilter();
    // At half the sample rate the filter lets everything pass unchanged.
    this.wall.frequency.value = context.sampleRate / 2;
    this.wall.Q.value = 0.3;
    alwaysStereo(this.wall).connect(this.wallLevel);
    this.ambienceDucks = [gain(1, this.wall), gain(1, this.output)];
    this.buses = {
      music: gain(1, this.musicDuck),
      ambience: gain(1, this.ambienceDucks[0]!),
      rooms: gain(1, this.ambienceDucks[1]!),
      effects: gain(1, this.output),
      cues: gain(1, this.output),
    };
    // Rooms answer without bass, which would only blur the picture.
    const highpass = (frequency: number): BiquadFilterNode => {
      const filter = context.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = frequency;
      filter.Q.value = 0.5;
      return filter;
    };
    this.roomSend = context.createGain();
    this.roomInput = highpass(170);
    this.roomSend.connect(this.roomInput);
    this.hallSend = context.createGain();
    this.musicHall = context.createGain();
    const hallInput = highpass(190);
    this.hallSend.connect(hallInput);
    const musicHallLevel = gain(1, hallInput);
    this.musicHall.connect(musicHallLevel);
    this.musicLevels = [musicLevel, musicHallLevel];
    this.rooms = ROOMS.map((name) => {
      const convolver = context.createConvolver();
      convolver.normalize = false;
      // These are the echoes of the street, so they stay outside as well.
      const node = gain(0, this.wall);
      convolver.connect(node);
      return { gain: node, name: `room-${name}`, convolver, open: false };
    });
    this.hall = context.createConvolver();
    this.hall.normalize = false;
    hallInput.connect(this.hall).connect(gain(1, this.output));
    this.vibrato = context.createOscillator();
    this.vibrato.frequency.value = 4.9;
    this.vibrato.start();
  }

  get now(): number {
    return this.context.currentTime;
  }

  /** Connects the rooms once their echoes are calculated. */
  openRooms(): void {
    for (const { name, convolver } of this.rooms) {
      convolver.buffer = this.library.get(name)?.[0] ?? null;
    }
    this.hall.buffer = this.library.get('room-hall')?.[0] ?? null;
    this.lastOpenness = -1;
    this.setOpenness(0.5);
  }

  /** From 0 (narrow lane) over the square to 1 (open field). Unused rooms cost nothing. */
  setOpenness(openness: number): void {
    if (Math.abs(openness - this.lastOpenness) < 0.02) return;
    this.lastOpenness = openness;
    const lane = 1 - smoothstep(0.12, 0.45, openness);
    const field = smoothstep(0.55, 0.9, openness);
    const levels = [lane * 0.9, (1 - lane) * (1 - field) * 0.8, field * 0.5];
    this.rooms.forEach((item, i) => {
      const level = levels[i]!;
      glide(item.gain.gain, level, this.now, 0.35);
      const open = level > 0.001;
      if (open === item.open) return;
      item.open = open;
      if (open) this.roomInput.connect(item.convolver);
      else this.roomInput.disconnect(item.convolver);
    });
  }

  setVolume(value: number): void {
    // The limiter keeps loud moments in check, so the quiet city may come close to usual music.
    glide(this.output.gain, 4.4 * clamp(value, 0, 1) ** 1.6, this.now, 0.04);
  }

  setMusic(value: number): void {
    this.musicVolume = clamp(value, 0, 1) ** 1.6;
    for (const { gain } of this.musicLevels) glide(gain, this.musicVolume, this.now, 0.04);
  }

  fade(level: number, seconds: number): void {
    glide(this.fader.gain, level, this.now, seconds / 4);
  }

  /** Below water everything sounds dull. */
  submerge(on: boolean): void {
    glide(this.ears.frequency, on ? 520 : OPEN_EARS, this.now, on ? 0.05 : 0.12);
  }

  /** What the walls leave of the street. The cutoff is a share of what the ear can hear. */
  setWalls(level: number, openness: number): void {
    glide(this.wallLevel.gain, level, this.now, 0.12);
    const { sampleRate } = this.context;
    glide(this.wall.frequency, (sampleRate / 2) * openness, this.now, 0.12);
  }

  /** Makes room for an important moment. */
  duck(music: number, ambience: number, hold: number, release: number): void {
    const { now } = this;
    for (const [param, level] of [
      [this.musicDuck.gain, music],
      [this.musicHall.gain, music],
      ...this.ambienceDucks.map((node) => [node.gain, ambience] as const),
    ] as const) {
      param.cancelScheduledValues(now);
      param.setTargetAtTime(level, now, 0.12);
      param.setTargetAtTime(1, now + hold, release / 3);
    }
  }

  /** Active voices, for the test page. */
  get active(): number {
    return this.limiter.active(this.now);
  }

  private choose(shot: Shot, count: number): number {
    if (shot.variant !== undefined) return shot.variant % count;
    // The same sample never plays twice in a row.
    const last = this.lastVariant.get(shot.name) ?? -1;
    let variant = this.random.int(0, count - 1);
    if (variant === last) variant = (variant + 1) % count;
    this.lastVariant.set(shot.name, variant);
    return variant;
  }

  play(shot: Shot): void {
    const { context, library, now } = this;
    const buffers = library.get(shot.name);
    if (!buffers || shot.gain < 0.0005) return;
    const start = Math.max(shot.at ?? now, now);
    let buffer: AudioBuffer | undefined;
    let rate = shot.rate ?? 1;
    const notes = library.notesOf(shot.name);
    if (notes && shot.midi !== undefined) {
      let best = 0;
      for (let i = 1; i < notes.length; i++) {
        if (Math.abs(notes[i]! - shot.midi) < Math.abs(notes[best]! - shot.midi)) best = i;
      }
      buffer = buffers[best];
      rate *= 2 ** ((shot.midi - notes[best]!) / 12);
    } else buffer = buffers[this.choose(shot, buffers.length)];
    if (!buffer) return;

    const { hold } = shot;
    const attack = shot.attack ?? 0;
    const release = shot.release ?? 0.1;
    const duration =
      hold === undefined ? buffer.duration / rate : attack + hold + release * 1.6 + 0.05;
    const slot = this.limiter.acquire(start, duration, shot.priority ?? 1);
    if (slot < 0) return;
    const old = this.voices[slot];
    if (old && old.end > start) {
      glide(old.gain.gain, 0, start, 0.02);
      old.source.stop(start + 0.12);
    }

    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    const gain = context.createGain();
    if (hold === undefined) gain.gain.value = shot.gain;
    else {
      source.loop = true;
      // A new gain is 1. The source may begin a fraction of a sample before the first event, and
      // without this line that single sample would be heard as a click.
      gain.gain.value = 0;
      gain.gain.setValueAtTime(0, start);
      gain.gain.setTargetAtTime(shot.gain, start, attack / 3);
      gain.gain.setTargetAtTime(0, start + attack + hold, release / 4);
    }
    let tail: AudioNode = source;
    if (shot.lowpass !== undefined) {
      const filter = context.createBiquadFilter();
      filter.frequency.value = shot.lowpass;
      filter.Q.value = 0.4;
      tail = tail.connect(filter);
    }
    tail = tail.connect(gain);
    if (shot.place) {
      const panner = context.createPanner();
      panner.panningModel = shot.hrtf ? 'HRTF' : 'equalpower';
      panner.refDistance = shot.near ?? 4;
      panner.rolloffFactor = 1;
      panner.positionX.value = shot.place.x;
      panner.positionY.value = shot.place.y;
      panner.positionZ.value = shot.place.z;
      tail = tail.connect(panner);
    } else if (shot.pan) {
      const panner = context.createStereoPanner();
      panner.pan.value = clamp(shot.pan, -1, 1);
      tail = tail.connect(panner);
    }
    const far = shot.bus === 'effects' && shot.place && this.beyond?.(shot.place);
    tail.connect(shot.output ?? (far || this.buses[shot.bus]));
    this.send(tail, shot.room, this.roomSend);
    this.send(tail, shot.hall, shot.bus === 'music' ? this.musicHall : this.hallSend);
    if (shot.vibrato) {
      const depth = context.createGain();
      depth.gain.setValueAtTime(0, start);
      depth.gain.setTargetAtTime(shot.vibrato, start + 0.35, 0.3);
      this.vibrato.connect(depth).connect(source.detune);
      source.addEventListener('ended', () => this.vibrato.disconnect(depth));
    }
    source.start(start, hold === undefined ? 0 : this.random.next() * buffer.duration);
    if (hold !== undefined) source.stop(start + duration);
    const voice = { source, gain, end: start + duration };
    this.voices[slot] = voice;
    this.alive.add(voice);
    source.addEventListener('ended', () => this.alive.delete(voice));
  }

  /** Ends every sound, and those that are planned for later never begin. Loops go on. */
  silence(): void {
    const { now } = this;
    for (const { source, gain } of this.alive) {
      glide(gain.gain, 0, now, 0.04);
      source.stop(now + 0.25);
    }
    this.alive.clear();
    for (let slot = 0; slot < this.limiter.capacity; slot++) this.limiter.release(slot);
    this.voices.length = 0;
  }

  private send(from: AudioNode, level: number | undefined, target: AudioNode): void {
    if (!level) return;
    const node = this.context.createGain();
    node.gain.value = level;
    from.connect(node).connect(target);
  }
}

/** Texture that repeats all the time. While it is silent it doesn't run. */
export class Loop {
  private readonly mixer: Mixer;
  private readonly name: string;
  private readonly target: AudioNode;
  private readonly cutoff: number;
  private readonly room: number;
  private source: AudioBufferSourceNode | undefined;
  private gain: GainNode | undefined;
  private filter: BiquadFilterNode | undefined;
  private level = 0;
  private rate = 1;
  private frequency = 0;
  private quiet = 0;

  constructor(mixer: Mixer, name: string, target: AudioNode, cutoff = 0, room = 0) {
    this.mixer = mixer;
    this.name = name;
    this.target = target;
    this.cutoff = cutoff;
    this.room = room;
  }

  /** Called several times per second. Only real changes reach the audio thread. */
  set(level: number, rate = 1, cutoff = this.cutoff, time = 0.12): void {
    const { mixer } = this;
    if (!this.source) {
      if (level < 0.002) return;
      this.begin(rate, cutoff);
    }
    if (!this.source || !this.gain) return;
    if (Math.abs(level - this.level) > 0.002 + this.level * 0.02) {
      this.level = level;
      glide(this.gain.gain, level, mixer.now, time);
    }
    if (Math.abs(rate - this.rate) > 0.004) {
      this.rate = rate;
      glide(this.source.playbackRate, rate, mixer.now, time);
    }
    if (this.filter && Math.abs(cutoff - this.frequency) > this.frequency * 0.02) {
      this.frequency = cutoff;
      glide(this.filter.frequency, cutoff, mixer.now, time);
    }
    this.quiet = level < 0.002 ? this.quiet + 1 : 0;
    if (this.quiet > 40) this.stop();
  }

  stop(): void {
    if (!this.source || !this.gain) return;
    glide(this.gain.gain, 0, this.mixer.now, 0.08);
    this.source.stop(this.mixer.now + 0.5);
    this.source = undefined;
    this.level = 0;
    this.quiet = 0;
  }

  private begin(rate: number, cutoff: number): void {
    const { context, library, random, roomSend, now } = this.mixer;
    const buffer = library.get(this.name)?.[0];
    if (!buffer) return;
    this.source = context.createBufferSource();
    this.source.buffer = buffer;
    this.source.loop = true;
    this.source.playbackRate.value = rate;
    this.rate = rate;
    this.level = 0;
    this.quiet = 0;
    this.gain = context.createGain();
    this.gain.gain.value = 0;
    let tail: AudioNode = this.source;
    if (this.cutoff > 0) {
      this.filter = context.createBiquadFilter();
      this.filter.frequency.value = cutoff;
      this.filter.Q.value = 0.5;
      this.frequency = cutoff;
      tail = tail.connect(this.filter);
    }
    tail.connect(this.gain).connect(this.target);
    if (this.room > 0) {
      const send = context.createGain();
      send.gain.value = this.room;
      this.gain.connect(send).connect(roomSend);
    }
    this.source.start(now, random.next() * buffer.duration);
  }
}
