import type { HouseKind, Nearby } from '../gameplay/indoors.ts';
import { clamp, lerp, Random, smoothstep } from '../world/random.ts';
import { renderSpace } from './bank.ts';
import {
  bubble,
  burst,
  Filter,
  finish,
  loop,
  midiToFrequency,
  silence,
  strike,
  toPeak,
  wander,
  whistle,
  type Mode,
  type Point,
  type Samples,
} from './dsp.ts';
import type { AudioState } from './engine.ts';
import { alwaysStereo, glide, Loop, type Mixer, type Shot } from './mixer.ts';
import type { Music } from './music.ts';
import { BEAT, chordTone } from './theory.ts';

const RATE = 24000;
/** Samples that are calculated in one go, so that no frame waits for a sound. */
const SLICE = 12000;
const TAU = Math.PI * 2;

type Variants = Samples[][];
type Painting = (random: Random, rate: number) => Generator<undefined, Variants>;

/** Embers that glow and draw air, and wood that cracks now and then in small groups. */
function* paintFire(random: Random): Generator<undefined, Variants> {
  const [seconds, fold] = [11, 1];
  const out = silence(seconds + fold, RATE);
  const draught = new Filter('lowpass', RATE, 170, 0.7);
  const flame = new Filter('bandpass', RATE, 460, 0.6);
  const swell = wander(2000, 17, random);
  const flicker = wander(2000, 90, random);
  for (let i = 0; i < out.length; i++) {
    const x = random.next() * 2 - 1;
    const at = Math.floor((i / out.length) * 2000);
    out[i] =
      draught.next(x) * (0.5 + 0.5 * swell[at]!) * 0.42 +
      flame.next(x) * (0.35 + 0.65 * flicker[at]!) * swell[at]! * 0.16;
    if (i % SLICE === SLICE - 1) yield undefined;
  }
  for (let group = 0; group < 34; group++) {
    const start = random.next() * (seconds + fold);
    const cracks = random.int(1, 7);
    for (let i = 0; i < cracks; i++) {
      const size = random.next() ** 3;
      burst(out, RATE, random, {
        at: start + random.next() * 0.45,
        frequency: random.range(1300, 4600) * (1 - size * 0.5),
        q: 1.1,
        attack: 0.0012,
        decay: 0.008 + size * 0.035,
        gain: 0.1 + size * 0.34,
      });
    }
    if (group % 8 === 7) yield undefined;
  }
  return [loop([out], RATE, fold, 0.7)];
}

/** Turns of the potter's wheel in one second, and in one round of the loop. */
const TURNS = 1.6;
const ROUND = 12;

/** A heavy disc on a good bearing. It hums on A, and wet clay runs through the hands. */
function* paintWheel(random: Random): Generator<undefined, Variants> {
  const seconds = ROUND / TURNS;
  const fold = 2 / TURNS;
  const out = silence(seconds + fold, RATE);
  const bands = [
    [110, 9, 1.5],
    [165, 9, 0.8],
    [221, 8, 0.35],
  ].map(([f, q, gain]) => [new Filter('bandpass', RATE, f!, q), gain!] as const);
  const clay = new Filter('bandpass', RATE, 1500, 0.7);
  const touch = wander(1000, 9, random);
  for (let i = 0; i < out.length; i++) {
    const turn = (i / RATE) * TURNS;
    const x = random.next() * 2 - 1;
    let hum = 0;
    for (const [filter, gain] of bands) hum += filter.next(x) * gain;
    const once = 0.5 + 0.5 * Math.cos(TAU * turn);
    out[i] =
      hum * (0.75 + 0.25 * once) +
      clay.next(x) * once ** 3 * touch[Math.floor((i / out.length) * 1000)]! * 0.12;
    if (i % SLICE === SLICE - 1) yield undefined;
  }
  yield undefined;
  const [data] = loop([out], RATE, fold, 0.4) as [Samples];
  // Whole numbers of waves fit into the loop, so the pure tone has no seam either.
  for (const [f, gain] of [
    [110, 0.12],
    [165, 0.05],
  ] as const) {
    const waves = Math.round(f * seconds);
    for (let i = 0; i < data.length; i++) {
      const t = i / data.length;
      const beat = 0.7 + 0.3 * Math.sin(TAU * 3 * t);
      data[i]! += Math.sin(TAU * waves * t) * gain * beat;
      if (i % (SLICE * 3) === 0) yield undefined;
    }
  }
  return [[toPeak(data, 0.6)]];
}

/** Flat hands pat a lump of clay into the middle of the wheel. */
function* paintClay(random: Random): Generator<undefined, Variants> {
  const all: Variants = [];
  for (let variant = 0; variant < 4; variant++) {
    const out = silence(0.3, RATE);
    const lump: Mode[] = [
      [random.range(92, 112), 1, 0.12],
      [random.range(180, 215), 0.5, 0.07],
    ];
    strike(out, RATE, lump, 0.002, 0.4, 0.006);
    burst(out, RATE, random, {
      kind: 'lowpass',
      frequency: random.range(620, 900),
      attack: 0.004,
      decay: 0.07,
      gain: 0.9,
    });
    // The palm comes off again.
    burst(out, RATE, random, {
      at: 0.075,
      frequency: 1500,
      attack: 0.012,
      decay: 0.045,
      gain: 0.12,
    });
    all.push(finish([out], RATE, 0.7, 0.05));
  }
  yield undefined;
  return all;
}

/** Somebody takes a page by its corner, turns it and strokes it flat. */
function* paintPages(random: Random): Generator<undefined, Variants> {
  const all: Variants = [];
  for (let variant = 0; variant < 4; variant++) {
    const length = random.range(0.55, 0.8);
    const out = silence(length + 0.3, RATE);
    const low = new Filter('bandpass', RATE, random.range(1100, 1500), 0.7);
    const high = new Filter('bandpass', RATE, random.range(3300, 4400), 0.8);
    const crumple = wander(400, 46, random);
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE / length;
      const x = random.next() * 2 - 1;
      const lift = Math.exp(-(((t - 0.16) / 0.09) ** 2)) * 0.5;
      const swing = Math.exp(-(((t - 0.62) / 0.2) ** 2));
      const rough = 0.25 + 0.75 * crumple[Math.min(399, Math.floor(t * 300))]! ** 2;
      out[i] = (low.next(x) * swing + high.next(x) * (lift + swing * 0.55)) * rough;
    }
    burst(out, RATE, random, {
      at: length * 0.88,
      kind: 'lowpass',
      frequency: 700,
      attack: 0.012,
      decay: 0.1,
      gain: 0.35,
    });
    all.push(finish([out], RATE, 0.7, 0.15));
    yield undefined;
  }
  return all;
}

/** An old clock in a wooden case: tick and tock. */
function* paintClock(random: Random): Generator<undefined, Variants> {
  const all: Variants = [];
  for (const pitch of [1, 0.84]) {
    const out = silence(0.3, RATE);
    const works: Mode[] = [
      [1240 * pitch, 0.4, 0.035],
      [2130 * pitch, 0.22, 0.022],
      [3350 * pitch, 0.08, 0.014],
      [318 * pitch, 0.8, 0.09],
      [186, 0.6, 0.12],
    ];
    strike(out, RATE, works, 0.002, 0.5, 0.0022);
    // The wheel behind it falls back.
    strike(out, RATE, works.slice(0, 2), 0.028, 0.09, 0.002);
    burst(out, RATE, random, { at: 0.002, frequency: 1500, decay: 0.012, gain: 0.12 });
    all.push(finish([out], RATE, 0.7, 0.05));
  }
  yield undefined;
  return all;
}

/** One tooth of a hub. A few of them make a ratchet, many of them a wheel that spins. */
function* paintPawl(random: Random): Generator<undefined, Variants> {
  const all: Variants = [];
  for (let variant = 0; variant < 5; variant++) {
    const out = silence(0.09, RATE);
    const off = random.range(0.94, 1.06);
    const hub: Mode[] = [
      [980 * off, 0.4, 0.03],
      [1730 * off, 0.35, 0.024],
      [2910 / off, 0.2, 0.016],
      [430, 0.35, 0.04],
    ];
    strike(out, RATE, hub, 0.001, random.range(0.75, 1), 0.0012);
    burst(out, RATE, random, { at: 0.001, frequency: 2600, q: 1, decay: 0.007, gain: 0.25 });
    all.push(finish([out], RATE, 0.7, 0.02));
  }
  yield undefined;
  return all;
}

/** Bread that has just left the oven sings: its crust cracks while it cools down. */
function* paintCrust(random: Random): Generator<undefined, Variants> {
  const all: Variants = [];
  for (let variant = 0; variant < 3; variant++) {
    const out = silence(2.4, RATE);
    for (let i = 0; i < 46; i++)
      burst(out, RATE, random, {
        at: 0.02 + random.next() ** 1.4 * 2.2,
        frequency: random.range(2400, 5600),
        q: 2,
        decay: random.range(0.004, 0.014),
        gain: random.next() ** 2,
      });
    all.push(finish([out], RATE, 0.7, 0.2));
    yield undefined;
  }
  return all;
}

/** Far out in the reeds: a curlew twice, and the deep call of a bittern. */
function* paintMarsh(random: Random): Generator<undefined, Variants> {
  const all: Variants = [];
  for (let variant = 0; variant < 2; variant++) {
    const out = silence(3.4, RATE);
    let at = 0.03;
    for (let i = 0; i < 2 + variant; i++) {
      const low = random.range(1380, 1500);
      const high = low * random.range(1.42, 1.55);
      const call: Point[] = [
        [0, low * 0.96, 0],
        [0.07, low, 0.55],
        [0.3, low * 1.05, 0.7],
        [0.43, high, 1],
        [0.55, high * 0.98, 0.5],
        [0.66, high * 0.9, 0],
      ];
      whistle(out, RATE, at, call, 0.12, 0.6);
      at += random.range(0.82, 0.98);
    }
    // The end becomes a bubbling trill.
    for (let i = 0; i < 7; i++) {
      const top = 2050 - i * 45;
      const drop: Point[] = [
        [0, top * 0.8, 0],
        [0.03, top, 0.7 - i * 0.07],
        [0.075, top * 0.84, 0],
      ];
      whistle(out, RATE, at, drop, 0.12, 0.5);
      at += 0.085;
    }
    all.push(finish([out], RATE, 0.7, 0.05));
    yield undefined;
  }
  const out = silence(4.2, RATE);
  for (const at of [0.1, 1.9]) {
    const boom: Point[] = [
      [0, 128, 0],
      [0.12, 146, 0.25],
      [0.3, 150, 0.12],
      [0.42, 164, 1],
      [0.85, 158, 0.8],
      [1.15, 150, 0],
    ];
    whistle(out, RATE, at, boom, 0.3, 0.6);
  }
  all.push(finish([out], RATE, 0.7, 0.1));
  return all;
}

/** Water shortly before it boils: a deep rumble, many small bubbles and a little steam. */
function* paintSimmer(random: Random): Generator<undefined, Variants> {
  const [seconds, fold] = [8, 1];
  const out = silence(seconds + fold, RATE);
  const rumble = new Filter('lowpass', RATE, 230, 0.8);
  const steam = new Filter('bandpass', RATE, 3300, 0.6);
  const swell = wander(1000, 26, random);
  for (let i = 0; i < out.length; i++) {
    const x = random.next() * 2 - 1;
    const much = swell[Math.floor((i / out.length) * 1000)]!;
    out[i] = rumble.next(x) * (0.35 + 0.65 * much) * 0.6 + steam.next(x) * 0.035;
    if (i % SLICE === SLICE - 1) yield undefined;
  }
  for (let i = 0; i < 340; i++) {
    const at = random.next() * (seconds + fold);
    bubble(out, RATE, at, 240 * 3.4 ** random.next(), 0.05 + 0.3 * random.next() ** 3, 0.3);
    if (i % 12 === 11) yield undefined;
  }
  return [loop([out], RATE, fold, 0.6)];
}

/** One stroke of chalk: it touches the board, and then rubs along it. */
function* paintChalk(random: Random): Generator<undefined, Variants> {
  const all: Variants = [];
  for (const way of [0.1, 0.16, 0.22, 0.32]) {
    const out = silence(way + 0.12, RATE);
    const dry = new Filter('bandpass', RATE, random.range(2900, 3500), 0.8);
    const board = new Filter('bandpass', RATE, random.range(620, 780), 1);
    const grit = wander(300, 90, random);
    for (let i = 0; i < way * RATE; i++) {
      const t = i / RATE / way;
      const x = (random.next() * 2 - 1) * (0.3 + 0.7 * grit[Math.floor(t * 300)]!);
      out[i] = (dry.next(x) * 0.6 + board.next(x) * 0.4) * Math.sin(Math.PI * t ** 0.7) ** 0.8;
    }
    const wood: Mode[] = [
      [random.range(250, 290), 1, 0.06],
      [random.range(900, 1050), 0.4, 0.025],
    ];
    strike(out, RATE, wood, 0.002, 0.45, 0.002);
    all.push(finish([out], RATE, 0.7, 0.04));
    yield undefined;
  }
  return all;
}

/** The pestle goes round in a stone mortar once, over seeds that become finer. */
function* paintMortar(random: Random): Generator<undefined, Variants> {
  const all: Variants = [];
  for (let variant = 0; variant < 3; variant++) {
    const length = 0.72;
    const out = silence(length + 0.1, RATE);
    const stone = new Filter('bandpass', RATE, random.range(1500, 1800), 0.8);
    const bowl = new Filter('bandpass', RATE, random.range(480, 560), 2.5);
    const grit = wander(300, 70, random);
    for (let i = 0; i < length * RATE; i++) {
      const t = i / RATE / length;
      const x = (random.next() * 2 - 1) * (0.35 + 0.65 * grit[Math.floor(t * 300)]!);
      const round = Math.sin(Math.PI * t) ** 1.2;
      out[i] = (stone.next(x) * 0.45 + bowl.next(x) * 0.8) * round;
    }
    for (let i = 0; i < 16; i++)
      burst(out, RATE, random, {
        at: random.range(0.08, 0.6),
        frequency: random.range(1700, 3600),
        q: 1.5,
        decay: random.range(0.006, 0.018),
        gain: 0.35 * random.next() ** 2,
      });
    all.push(finish([out], RATE, 0.7, 0.06));
    yield undefined;
  }
  return all;
}

/** Old boards bend below a foot. The wood sticks and slips, faster and then slower again. */
function* paintCreak(random: Random): Generator<undefined, Variants> {
  const all: Variants = [];
  for (let variant = 0; variant < 3; variant++) {
    const length = random.range(0.5, 0.9);
    const out = silence(length + 0.3, RATE);
    const boards = [
      [random.range(330, 400), 7, 1],
      [random.range(760, 880), 8, 0.6],
      [random.range(1350, 1600), 7, 0.25],
    ].map(([f, q, gain]) => [new Filter('bandpass', RATE, f!, q), gain!] as const);
    const top = random.range(52, 78);
    let phase = 0;
    for (let i = 0; i < out.length; i++) {
      const t = Math.min(1, i / RATE / length);
      phase += (18 + top * Math.sin(Math.PI * t ** 0.8) + random.range(-9, 9)) / RATE;
      let slip = 0;
      if (phase >= 1) {
        phase -= 1;
        slip = Math.sin(Math.PI * t) * random.range(0.6, 1);
      }
      for (const [filter, gain] of boards) out[i]! += filter.next(slip) * gain;
    }
    all.push(finish([out], RATE, 0.7, 0.15));
    yield undefined;
  }
  return all;
}

/** The birds are tuned to this note, and played faster or slower for all others. */
const PORCELAIN = 93;

/** Two birds of thin porcelain touch each other on their threads. */
function* paintPorcelain(random: Random): Generator<undefined, Variants> {
  const all: Variants = [];
  const f = midiToFrequency(PORCELAIN);
  for (let variant = 0; variant < 4; variant++) {
    const out = silence(0.8, RATE);
    const bird = (): Mode[] => [
      [f, 1, random.range(0.5, 0.65)],
      [f * random.range(2.28, 2.4), random.range(0.2, 0.4), 0.2],
      [f * random.range(3.7, 4.1), random.range(0.08, 0.2), 0.09],
      [f * 5.3, 0.06, 0.04],
    ];
    strike(out, RATE, bird(), 0.002, 1, 0.0016);
    // They swing back and touch once more, sometimes twice.
    let at = 0.002;
    for (let i = 0; i <= variant % 2; i++) {
      at += random.range(0.07, 0.13);
      strike(out, RATE, bird(), at, random.range(0.2, 0.4), 0.002);
    }
    all.push(finish([out], RATE, 0.7, 0.1));
  }
  yield undefined;
  return all;
}

/** The shuttle glides over the threads from one box to the other, and knocks at its end. */
function* paintShuttle(random: Random): Generator<undefined, Variants> {
  const all: Variants = [];
  for (let variant = 0; variant < 4; variant++) {
    const way = random.range(0.24, 0.3);
    const out = silence(way + 0.25, RATE);
    const wood = new Filter('bandpass', RATE, random.range(850, 1100), 0.9);
    const thread = new Filter('bandpass', RATE, 2700, 0.7);
    const rough = wander(200, 40, random);
    for (let i = 0; i < way * RATE; i++) {
      const t = i / RATE / way;
      const x = random.next() * 2 - 1;
      const glides = Math.sin(Math.PI * t) ** 0.7 * (0.5 + 0.5 * rough[Math.floor(t * 200)]!);
      out[i] = (wood.next(x) * 0.5 + thread.next(x) * 0.22) * glides;
    }
    const box: Mode[] = [
      [random.range(560, 640), 0.7, 0.07],
      [random.range(1180, 1320), 0.35, 0.04],
      [240, 0.5, 0.09],
    ];
    strike(out, RATE, box, way, 0.8, 0.002);
    all.push(finish([out], RATE, 0.7, 0.05));
    yield undefined;
  }
  return all;
}

/** The heavy beam of a loom presses a new thread against the cloth. */
function* paintBeater(random: Random): Generator<undefined, Variants> {
  const all: Variants = [];
  for (let variant = 0; variant < 4; variant++) {
    const out = silence(0.45, RATE);
    const beam: Mode[] = [
      [random.range(84, 96), 1, 0.2],
      [random.range(168, 190), 0.6, 0.13],
      [random.range(395, 440), 0.22, 0.06],
    ];
    strike(out, RATE, beam, 0.004, 0.6, 0.007);
    // The cloth takes the hardness, and the reed rattles a little.
    burst(out, RATE, random, {
      at: 0.002,
      kind: 'lowpass',
      frequency: random.range(480, 640),
      attack: 0.005,
      decay: 0.09,
      gain: 0.8,
    });
    burst(out, RATE, random, { at: 0.004, frequency: 2300, attack: 0.003, decay: 0.05, gain: 0.1 });
    all.push(finish([out], RATE, 0.7, 0.05));
  }
  yield undefined;
  return all;
}

/** First echoes of a furnished room, of the library with its gallery, and of a hall of glass. */
const CHAMBER = [
  [0.0042, 0.8],
  [0.0071, 0.75],
  [0.0108, 0.6],
  [0.0157, 0.45],
  [0.0223, 0.3],
] as const;
const GALLERY = [
  [0.012, 0.6],
  [0.0187, 0.55],
  [0.0284, 0.45],
  [0.0421, 0.35],
  [0.0605, 0.25],
] as const;
const ATRIUM = [
  [0.0175, 0.5],
  [0.0262, 0.5],
  [0.0357, 0.45],
  [0.0491, 0.35],
  [0.0713, 0.25],
] as const;
const paintEcho = (space: Parameters<typeof renderSpace>[0]): Painting =>
  function* paint(random, rate) {
    return [yield* renderSpace(space, random, rate)];
  };

/** Sounds that only open houses need. They are calculated when somebody comes close to one. */
export const ROOM_SOUNDS: Record<string, Painting> = {
  fire: paintFire,
  wheel: paintWheel,
  clay: paintClay,
  page: paintPages,
  clock: paintClock,
  pawl: paintPawl,
  crust: paintCrust,
  marsh: paintMarsh,
  simmer: paintSimmer,
  chalk: paintChalk,
  mortar: paintMortar,
  creak: paintCreak,
  porcelain: paintPorcelain,
  shuttle: paintShuttle,
  beater: paintBeater,
  chamber: paintEcho({
    seconds: 0.4,
    echoes: CHAMBER,
    tailLevel: 0.3,
    build: 0.004,
    bright: 4000,
    dark: 1300,
  }),
  gallery: paintEcho({
    seconds: 0.95,
    echoes: GALLERY,
    tailLevel: 0.24,
    build: 0.014,
    bright: 4400,
    dark: 1300,
  }),
  atrium: paintEcho({
    seconds: 2.1,
    echoes: ATRIUM,
    tailLevel: 0.17,
    build: 0.02,
    bright: 7500,
    dark: 2700,
  }),
};
/** These answer in the rate of the context, because a convolver can't change it. */
const ECHOES = ['chamber', 'gallery', 'atrium'] as const;
type Echo = (typeof ECHOES)[number];
/** How loud they answer to somebody inside. */
const ANSWERS: Record<Echo, number> = { chamber: 0.3, gallery: 0.45, atrium: 0.5 };
/** Tiles and water throw back more, curtains and full rows of seats much less. */
const SPECIAL: Partial<Record<HouseKind, number>> = {
  bath: 0.6,
  theatre: 0.12,
  radio: 0.08,
  swap: 0.18,
};

/** The echo of each house, and the sounds that have to be made for it. */
const NEEDS: Record<HouseKind, readonly [Echo, ...string[]]> = {
  cafe: ['chamber'],
  library: ['gallery', 'page', 'clock'],
  bakery: ['chamber', 'fire', 'crust'],
  pottery: ['chamber', 'wheel', 'clay'],
  workshop: ['chamber', 'pawl'],
  music: ['chamber'],
  seeds: ['chamber'],
  study: ['chamber', 'clock', 'marsh'],
  home: ['chamber', 'clock', 'simmer'],
  school: ['chamber', 'chalk'],
  kitchen: ['chamber', 'simmer'],
  herbs: ['chamber', 'mortar'],
  bath: ['atrium'],
  theatre: ['chamber', 'creak'],
  sails: ['chamber', 'creak'],
  farm: ['chamber', 'wheel'],
  stars: ['gallery', 'clock'],
  glass: ['chamber', 'fire'],
  swap: ['chamber', 'pawl'],
  print: ['chamber', 'creak', 'beater', 'page'],
  radio: ['chamber', 'fire', 'page', 'pawl'],
  toys: ['chamber', 'clock', 'pawl'],
  grove: ['atrium', 'porcelain'],
  spring: ['atrium'],
  loom: ['atrium', 'shuttle', 'beater'],
};

/** How much of the street comes in: its level, and the share of the tones that the ear can hear. */
export function wallsAt(
  near?: Pick<Nearby, 'inside' | 'door'>,
  hall = false,
): { level: number; openness: number } {
  if (!near || near.inside === 0) return { level: 1, openness: 1 };
  if (hall) {
    // Glass holds back less than walls, and the gate is wide.
    const far = near.inside * (0.4 + 0.6 * smoothstep(1, 10, near.door));
    return { level: 0.12 ** far, openness: 0.05 ** far };
  }
  // The open door is the only way in, so the street fades with every step away from it.
  const shut = near.inside * (0.4 + 0.6 * smoothstep(0.5, 6.5, near.door));
  return { level: 0.08 ** shut, openness: 0.025 ** shut };
}

/** How much of the room can be heard: 1 inside, and only a little on the street close to the door. */
export function presenceAt(near: Pick<Nearby, 'inside' | 'door' | 'open'>): number {
  // The street is loud, so what comes out of the door has to be a little stronger than inside.
  const outside = 1.25 * near.open * clamp((12 - near.door) / 11, 0, 1) ** 1.3;
  return lerp(outside, 1, near.inside);
}

/** Plays something at a time and returns the seconds until its next turn. */
type Act = (at: number) => number;

interface Bed {
  /** Textures that go on all the time. */
  hold?: (time: number, life: number) => void;
  loops: Loop[];
  acts: { at: number; act: Act }[];
}

/** Seconds that single sounds are planned ahead. The music plans a little more. */
const AHEAD = 0.15;

interface Chain {
  /** Everything of the room comes together here. */
  mix: GainNode;
  /** The way through the door takes the treble. */
  veil: BiquadFilterNode;
  spot: PannerNode;
  /** For voices from the room while the player is on the street. */
  through: BiquadFilterNode;
  /** Whatever sounds in the room, for its echo. */
  echo: BiquadFilterNode;
  answers: Record<Echo, { convolver: ConvolverNode; gain: GainNode }>;
}

/** The inside of open houses: a quiet bed for each kind, its echo, and the walls to the street. */
export class RoomSound {
  private readonly mixer: Mixer;
  private readonly music: Music;
  /** Plays the sounds of the library and those that are made here. */
  private readonly own: Mixer;
  private readonly sounds = new Map<string, AudioBuffer[]>();
  private painting: { name: string; work: Generator<undefined, Variants> } | undefined;
  private chain: Chain | undefined;
  private near: Nearby | undefined;
  private bed: Bed | undefined;
  private presence = 0;
  /** How far the player was inside when the levels were set. */
  private depth = 0;
  /** Seconds until everything of the last house has faded. */
  private fading = 0;
  /** What is left of the street, as the mixer knows it. */
  private street = 1;
  private life = 0;
  private time = 0;

  constructor(mixer: Mixer, music: Music) {
    this.mixer = mixer;
    this.music = music;
    const { library } = mixer;
    const both = {
      get: (name: string) => this.sounds.get(name) ?? library.get(name),
      notesOf: (name: string) => library.notesOf(name),
    };
    this.own = Object.create(mixer, { library: { value: both } }) as Mixer;
  }

  /** Called about fifteen times per second. Far from all open houses there is nothing to do. */
  update(near: Nearby | undefined, state: AudioState, delta: number): void {
    if (!near && !this.near) return;
    this.time += delta;
    if (near?.house !== this.near?.house) {
      if (this.near) {
        // Somebody was carried away, for example by the map. The old room has to fade first.
        if (this.presence > 0) {
          this.fade(0, 0.06);
          this.fading = 0.4;
          this.setWalls(undefined);
        }
        this.fading -= delta;
        if (this.fading > 0) return;
        this.leave();
      }
      if (!near) return;
      this.enter(near);
    }
    this.near = near!;
    this.setWalls(near);
    this.life += (state.bloom - this.life) * (1 - Math.exp(-delta / 1.5));
    if (!this.prepare(near!)) return;
    this.place(near!);
    this.play();
  }

  /** Ends everything at once, for a new game. The next updates put the rest away. */
  silence(): void {
    if (!this.near) return;
    this.fade(0, 0.03);
    this.fading = 0.3;
    this.setWalls(undefined);
  }

  private fade(presence: number, time: number): void {
    this.presence = presence;
    this.music.level = 1;
    if (!this.chain) return;
    const { now } = this.mixer;
    glide(this.chain.mix.gain, presence, now, time);
    for (const name of ECHOES) glide(this.chain.answers[name].gain.gain, 0, now, time);
  }

  private setWalls(near: Nearby | undefined): void {
    const { level, openness } = wallsAt(near, near?.house.hall);
    // Only the way back to the open street has to be exact.
    if (level === this.street || (level < 1 && Math.abs(level - this.street) < 0.004)) return;
    this.street = level;
    this.mixer.setWalls(level, openness);
  }

  /** All nodes, made once for all houses. */
  private build(): Chain {
    const { context, buses } = this.mixer;
    const filter = (type: BiquadFilterType, frequency: number): BiquadFilterNode => {
      const node = context.createBiquadFilter();
      node.type = type;
      node.frequency.value = frequency;
      node.Q.value = 0.4;
      return alwaysStereo(node);
    };
    const mix = context.createGain();
    mix.gain.value = 0;
    const veil = filter('lowpass', 2000);
    const spot = context.createPanner();
    spot.panningModel = 'equalpower';
    spot.refDistance = 2.5;
    spot.rolloffFactor = 0.6;
    mix.connect(veil).connect(spot);
    // Small rooms would boom without this.
    const echo = filter('highpass', 180);
    const through = filter('lowpass', 1100);
    const muffled = context.createGain();
    muffled.gain.value = 0.5;
    through.connect(muffled).connect(buses.effects);
    const answer = (): Chain['answers'][Echo] => {
      const convolver = context.createConvolver();
      convolver.normalize = false;
      const gain = context.createGain();
      gain.gain.value = 0;
      convolver.connect(gain).connect(buses.rooms);
      return { convolver, gain };
    };
    const answers = { chamber: answer(), gallery: answer(), atrium: answer() };
    return { mix, veil, spot, through, echo, answers };
  }

  private enter({ house }: Nearby): void {
    this.chain ??= this.build();
    const { mixer, chain } = this;
    const { buses } = mixer;
    const { mix, veil, spot, echo, answers, through } = chain;
    glide(mix.gain, 0, mixer.now, 0.01);
    // Who turns the music off doesn't want to hear any in this house either.
    spot.connect(house.kind === 'music' ? buses.music : buses.rooms);
    if (house.kind !== 'music') veil.connect(echo);
    buses.effects.connect(echo);
    echo.connect(answers[NEEDS[house.kind][0]].convolver);
    mixer.beyond = (place) => {
      const within = house.contains(place);
      if (this.near && this.near.inside > 0.5) return within ? undefined : buses.ambience;
      return within ? through : undefined;
    };
  }

  private leave(): void {
    this.near = undefined;
    this.presence = 0;
    this.music.level = 1;
    this.fading = 0;
    for (const item of this.bed?.loops ?? []) item.stop();
    this.bed = undefined;
    this.mixer.beyond = undefined;
    // Nothing is connected any more, so nothing is calculated either.
    const { effects } = this.mixer.buses;
    const { spot, veil, echo } = this.chain!;
    spot.disconnect();
    veil.disconnect();
    veil.connect(spot);
    effects.disconnect(echo);
    echo.disconnect();
  }

  /** Makes the missing sounds piece by piece. Returns whether all of them are there. */
  private prepare({ house }: Nearby): boolean {
    if (this.bed) return true;
    const { context } = this.mixer;
    const missing = NEEDS[house.kind].find((name) => !this.sounds.has(name));
    if (missing) {
      const echo = ECHOES.find((name) => name === missing);
      const rate = echo ? context.sampleRate : RATE;
      if (this.painting?.name !== missing) {
        const work = ROOM_SOUNDS[missing]!(new Random(missing.length * 101 + 7), rate);
        this.painting = { name: missing, work };
      }
      const { done, value } = this.painting.work.next();
      if (!done) return false;
      this.painting = undefined;
      const buffers = value.map((channels) => {
        const buffer = context.createBuffer(channels.length, channels[0]!.length, rate);
        channels.forEach((data, i) => buffer.copyToChannel(data, i));
        return buffer;
      });
      this.sounds.set(missing, buffers);
      return false;
    }
    const [echo] = NEEDS[house.kind];
    const { convolver } = this.chain!.answers[echo];
    if (!convolver.buffer) {
      // This takes the browser a moment as well.
      convolver.buffer = this.sounds.get(echo)![0]!;
      return false;
    }
    this.bed = this.beds[house.kind]();
    return true;
  }

  /** The sound comes out of the door, and moves to its own place while the player walks in. */
  private place(near: Nearby): void {
    const { house, inside, door } = near;
    const { now } = this.mixer;
    const { mix, veil, spot, answers } = this.chain!;
    const presence = presenceAt(near);
    const moved = Math.abs(presence - this.presence) + Math.abs(inside - this.depth);
    // The two ends have to be exact.
    if (moved > 0.004 || (moved > 0 && (presence === 0 || inside % 1 === 0))) {
      this.presence = presence;
      this.depth = inside;
      glide(mix.gain, presence, now, 0.15);
      const outside = 2400 - 110 * Math.min(12, door);
      // The music of the city steps back, above all where somebody else plays.
      this.music.level = lerp(1, house.kind === 'music' ? 0.3 : 0.65, inside);
      glide(veil.frequency, outside * (9000 / outside) ** inside, now, 0.15);
      const [echo] = NEEDS[house.kind];
      for (const name of ECHOES) {
        const level = name === echo ? (SPECIAL[house.kind] ?? ANSWERS[name]) * inside : 0;
        glide(answers[name].gain.gain, level, now, 0.15);
      }
    }
    const { doorway, heart } = house;
    glide(spot.positionX, lerp(doorway.x, heart.x, inside), now, 0.1);
    glide(spot.positionY, lerp(doorway.y, heart.y, inside), now, 0.1);
    glide(spot.positionZ, lerp(doorway.z, heart.z, inside), now, 0.1);
  }

  private play(): void {
    const { now } = this.mixer;
    const bed = this.bed!;
    // A quarter that sleeps is quieter, also behind its doors.
    bed.hold?.(this.time, 0.5 + 0.5 * this.life);
    for (const item of bed.acts) {
      if (item.at < now - 0.3) item.at = now + 0.05;
      while (item.at < now + AHEAD) item.at += item.act(item.at);
    }
  }

  private sound(name: string, gain: number, at: number, more?: Partial<Shot>): void {
    this.own.play({ name, gain, at, bus: 'rooms', output: this.chain!.mix, priority: 0, ...more });
  }

  private loop(name: string, cutoff: number): Loop {
    return new Loop(this.own, name, this.chain!.mix, cutoff);
  }

  /** Nobody should be greeted by all sounds of a room at once. */
  private acts(...list: Act[]): Bed['acts'] {
    const { now, random } = this.mixer;
    return list.map((act) => ({ at: now + random.range(0.3, 2.5), act }));
  }

  private readonly beds: Record<HouseKind, () => Bed> = {
    /** Cups on saucers, and people who talk without any haste. */
    cafe: () => {
      const { random } = this.mixer;
      return {
        ...this.talk(0.036, 0.96, 0.86),
        acts: this.acts((at) => {
          const pan = random.range(-0.7, 0.7);
          const more = { pan, rate: random.range(0.78, 0.98), lowpass: random.range(2400, 3800) };
          this.sound('clink', random.range(0.015, 0.045), at, more);
          if (random.chance(0.35))
            this.sound('clink', 0.018, at + random.range(0.25, 0.6), { ...more, rate: 0.9 });
          return random.range(3, 11);
        }),
      };
    },
    /** A clock, and every now and then a page. */
    library: () => {
      const { random } = this.mixer;
      return {
        loops: [],
        acts: this.acts(this.clock(1, 0.042, 1), (at) => {
          this.sound('page', random.range(0.035, 0.07), at, {
            pan: random.range(-0.8, 0.8),
            rate: random.range(0.88, 1.08),
            lowpass: 4200,
          });
          return random.range(7, 21);
        }),
      };
    },
    /** The oven has been awake since four in the morning. */
    bakery: () => {
      const { random } = this.mixer;
      const fire = this.loop('fire', 3600);
      return {
        loops: [fire],
        hold: (time) => fire.set(0.085 + 0.015 * Math.sin(time * 0.13), 0.96),
        acts: this.acts((at) => {
          this.sound('crust', random.range(0.012, 0.025), at, {
            pan: random.range(0.2, 0.7),
            rate: random.range(0.9, 1.1),
          });
          return random.range(11, 32);
        }),
      };
    },
    /** The wheel hums, and rests while the next piece of clay is put on it. */
    pottery: () => {
      const { random } = this.mixer;
      const wheel = this.loop('wheel', 1800);
      let wanted = 1;
      let speed = 0;
      let before = this.time;
      return {
        loops: [wheel],
        hold: (time) => {
          // It is heavy, so it needs its time to start and to stop.
          speed += (wanted - speed) * (1 - Math.exp(-(time - before) / 1.6));
          before = time;
          wheel.set(0.05 * smoothstep(0.1, 0.8, speed), 0.55 + 0.45 * speed);
        },
        acts: this.acts((at) => {
          wanted = wanted > 0 && random.chance(0.55) ? 0 : random.range(0.82, 1.06);
          if (wanted > 0) return random.range(12, 30);
          const pats = random.int(2, 4);
          for (let i = 0; i < pats; i++)
            this.sound('clay', random.range(0.03, 0.05), at + 4.5 + i * random.range(0.42, 0.5), {
              rate: random.range(0.92, 1.08),
              lowpass: 1500,
            });
          // Hands in the bowl of water.
          this.sound('splash', 0.02, at + random.range(2, 3.4), {
            rate: random.range(1.5, 1.9),
            lowpass: 1700,
          });
          return random.range(7, 9);
        }),
      };
    },
    /** A nut is turned a little further, then the wheel spins until it stands. */
    workshop: () => {
      const { random } = this.mixer;
      const tooth = (at: number, gain: number, pan: number, rate: number): void =>
        this.sound('pawl', gain * random.range(0.7, 1), at, {
          pan,
          rate: rate * random.range(0.98, 1.02),
          lowpass: 3600,
        });
      let strokes = 0;
      let speed = 0;
      return {
        loops: [],
        acts: this.acts(
          (at) => {
            if (strokes === 0) strokes = random.int(2, 5);
            const teeth = random.int(5, 8);
            for (let i = 0; i < teeth; i++) tooth(at + i * 0.052, 0.085, -0.25, 0.8);
            strokes--;
            return strokes > 0 ? random.range(0.75, 0.95) : random.range(14, 34);
          },
          (at) => {
            // Teeth per second. Air and grease slow the wheel down.
            if (speed < 1.6) speed = random.range(11, 15);
            tooth(at, 0.025 + 0.025 * (speed / 15), 0.35, 1.25);
            const gap = 1 / speed;
            speed *= 0.975;
            return speed < 1.6 ? random.range(16, 38) : gap;
          },
        ),
      };
    },
    /** A cello maker tries a few notes, always in the harmony of the moment. */
    music: () => {
      const { music } = this;
      const { random } = this.mixer;
      let left = 0;
      let tone = 0;
      let bowed = false;
      return {
        loops: [],
        acts: this.acts((at) => {
          if (left === 0) {
            left = random.int(3, 6);
            tone = random.int(1, 3);
            bowed = !bowed && random.chance(0.4);
          }
          const midi = chordTone(music.chord, 48, tone);
          const gap = BEAT * random.pick(bowed ? [2, 2, 3] : [1, 1, 1.5, 2]);
          const more = { midi, bus: 'music', hall: 0.22 * this.presence, priority: 1 } as const;
          if (bowed) {
            const shape = { attack: 0.35, hold: gap * 0.8, release: 1.1, vibrato: 7 };
            this.sound('pad', 0.05, at, { ...more, ...shape, lowpass: 1000 });
          } else this.sound('pluck', random.range(0.055, 0.08), at, { ...more, lowpass: 1500 });
          left--;
          tone = clamp(tone + random.pick([-2, -1, 1, 1, 2]), 0, 6);
          return music.beatFrom(at + (left > 0 ? gap : random.range(9, 22))) - at;
        }),
      };
    },
    /** Water runs through the gutters of the beds, drops fall, and leaves touch each other. */
    seeds: () => {
      const { random } = this.mixer;
      const water = this.loop('canal', 1500);
      const leaves = this.loop('leaves', 2600);
      return {
        loops: [water, leaves],
        hold: (time) => {
          // The speed drifts, or the same bubbles would come back every few seconds.
          water.set(0.03 + 0.008 * Math.sin(time * 0.17), 1.2 + 0.16 * Math.sin(time * 0.061));
          leaves.set(0.022 * clamp(0.5 + Math.sin(time * 0.23) + Math.sin(time * 0.09), 0, 1), 0.7);
        },
        acts: this.acts(
          (at) => {
            const more = { pan: random.range(-0.8, 0.8), rate: random.range(0.95, 1.7) };
            this.sound('cave-drop', random.range(0.018, 0.05), at, { ...more, lowpass: 3000 });
            // Sometimes a second one follows from the same leaf.
            return random.chance(0.25) ? random.range(0.18, 0.4) : random.range(1.2, 5.5);
          },
          (at) => {
            this.sound('vine', 0.022, at, {
              pan: random.range(-0.6, 0.6),
              rate: random.range(0.7, 0.9),
              lowpass: 2400,
            });
            return random.range(17, 45);
          },
        ),
      };
    },
    /** A slow clock, glasses with pond water, and the marsh behind the window. */
    study: () => {
      const { random } = this.mixer;
      return {
        loops: [],
        acts: this.acts(
          this.clock(1.25, 0.028, 0.8),
          (at) => {
            this.sound('bubbles', random.range(0.022, 0.045), at, {
              pan: random.range(0.1, 0.6),
              rate: random.range(1.05, 1.6),
              lowpass: 1600,
            });
            return random.range(3.5, 12);
          },
          (at) => {
            const pan = random.range(-0.9, 0.9);
            const more = { pan, rate: random.range(0.94, 1.04), room: 0.6 * this.presence };
            const frogs = this.life > 0.5 && random.chance(0.35);
            this.sound(frogs ? 'frog' : 'marsh', random.range(0.02, 0.04), at, {
              ...more,
              lowpass: 1900,
            });
            return random.range(13, 34);
          },
        ),
      };
    },
    /** A small clock, water for tea, and somebody who hums without noticing it. */
    home: () => {
      const { random } = this.mixer;
      const kettle = this.loop('simmer', 2600);
      let boils = false;
      let heat = 0;
      let before = this.time;
      return {
        loops: [kettle],
        hold: (time) => {
          // It heats up slowly, and is quiet soon after somebody has taken it from the stove.
          heat += (+boils - heat) * (1 - Math.exp((before - time) / (boils ? 16 : 0.9)));
          before = time;
          kettle.set(0.05 * heat ** 2, 1.15 + 0.45 * heat);
        },
        acts: this.acts(
          this.clock(0.8, 0.02, 1.25),
          (at) => {
            boils = !boils;
            if (boils) return random.range(34, 55);
            this.sound('bubbles', 0.03, at + 2.4, { rate: 0.8, lowpass: 1500, pan: 0.2 });
            this.sound('clink', 0.022, at + 4.6, { rate: 0.85, lowpass: 3000, pan: 0.25 });
            return random.range(40, 80);
          },
          this.tune(
            { low: 55, notes: [4, 8], gaps: [1, 1, 1.5, 2], rest: [24, 55] },
            (at, midi, gap) => {
              const shape = { attack: 0.14, hold: gap * 0.7, release: 0.4, vibrato: 9 };
              this.sound('flute', 0.026, at, { midi, ...shape, lowpass: 620, pan: -0.15 });
            },
          ),
        ),
      };
    },
    /** Somebody writes on the board, others whisper, and the small bell hardly ever rings. */
    school: () => {
      const { music } = this;
      const { random } = this.mixer;
      let strokes = 0;
      let waited = false;
      return {
        ...this.talk(0.022, 1.24, 1.14),
        acts: this.acts(
          (at) => {
            if (strokes === 0) strokes = random.int(5, 14);
            this.sound('chalk', random.range(0.018, 0.034), at, {
              pan: -0.3 + random.range(-0.06, 0.06),
              rate: random.range(0.9, 1.08),
              lowpass: 3800,
            });
            strokes--;
            if (strokes === 0) return random.range(8, 24);
            // Between two words, the hand moves on.
            return random.chance(0.2) ? random.range(0.6, 0.9) : random.range(0.24, 0.42);
          },
          (at) => {
            const midi = chordTone(music.chord, 86, 0);
            if (waited)
              for (let i = 0; i < 3; i++)
                this.sound('chime', 0.016 - 0.004 * i, at + i * 0.42, { midi, lowpass: 3600 });
            waited = true;
            return random.range(110, 230);
          },
        ),
      };
    },
    /** A big pot, a knife on a board, and those who will eat together soon. */
    kitchen: () => {
      const { random } = this.mixer;
      const pot = this.loop('simmer', 1500);
      const voices = this.talk(0.022, 0.97, 0.87);
      let cuts = 0;
      let pace = 0.22;
      return {
        loops: [pot, ...voices.loops],
        hold: (time, life) => {
          pot.set(0.034 + 0.006 * Math.sin(time * 0.15), 0.64 + 0.05 * Math.sin(time * 0.053));
          voices.hold(time, life);
        },
        acts: this.acts(
          (at) => {
            if (cuts === 0) {
              cuts = random.int(6, 16);
              pace = random.range(0.2, 0.27);
            }
            this.sound('knock', random.range(0.02, 0.034), at, {
              pan: 0.3,
              rate: random.range(1.5, 1.62),
              lowpass: 2300,
            });
            cuts--;
            return cuts > 0 ? pace * random.range(0.95, 1.05) : random.range(9, 28);
          },
          (at) => {
            // The spoon at the edge of the pot
            const more = { pan: -0.2, rate: 0.62, lowpass: 2200 };
            this.sound('clink', random.range(0.014, 0.024), at, more);
            return random.range(12, 34);
          },
        ),
      };
    },
    /** Seeds are ground in a mortar, and a tincture drips into its bottle. */
    herbs: () => {
      const { random } = this.mixer;
      let rounds = 0;
      let drops = 0;
      return {
        loops: [],
        acts: this.acts(
          (at) => {
            if (rounds === 0) {
              rounds = random.int(6, 13);
              // The pestle touches the stone first.
              this.sound('clink', 0.016, at, { pan: -0.25, rate: 0.5, lowpass: 1500 });
              return 0.4;
            }
            this.sound('mortar', random.range(0.036, 0.055), at, {
              pan: -0.25 + random.range(-0.05, 0.05),
              rate: random.range(0.94, 1.06),
              lowpass: 3000,
            });
            rounds--;
            return rounds > 0 ? random.range(0.74, 0.82) : random.range(10, 26);
          },
          (at) => {
            // The less air is left in the bottle, the higher it sounds.
            this.sound('cave-drop', random.range(0.018, 0.028), at, {
              variant: 2,
              pan: 0.4,
              rate: 1.15 + 0.06 * drops,
              lowpass: 3200,
            });
            drops = (drops + 1) % 14;
            return drops > 0 ? random.range(1.9, 4.6) : random.range(12, 20);
          },
        ),
      };
    },
    /** Water runs over the edge of a warm pool, and the steam falls from the ceiling in drops. */
    bath: () => {
      const { random } = this.mixer;
      const edge = this.loop('canal', 1700);
      const outlet = this.loop('fountain', 800);
      return {
        loops: [edge, outlet],
        hold: (time) => {
          edge.set(0.03 + 0.006 * Math.sin(time * 0.13), 0.95 + 0.07 * Math.sin(time * 0.047));
          outlet.set(0.02, 0.56 + 0.03 * Math.sin(time * 0.071));
        },
        acts: this.acts(
          (at) => {
            this.sound('cave-drop', random.range(0.014, 0.042), at, {
              pan: random.range(-0.8, 0.8),
              rate: random.range(0.7, 1.35),
              lowpass: 3400,
            });
            return random.chance(0.2) ? random.range(0.2, 0.5) : random.range(1.8, 7);
          },
          (at) => {
            // Somebody moves in the water.
            const more = { pan: random.range(-0.5, 0.5), rate: random.range(0.62, 0.78) };
            this.sound('splash', random.range(0.012, 0.02), at, { ...more, lowpass: 1100 });
            return random.range(17, 48);
          },
        ),
      };
    },
    /** The stage creaks, and somebody looks for the tune of the next play. */
    theatre: () => {
      const { random } = this.mixer;
      return {
        loops: [],
        acts: this.acts(
          (at) => {
            this.sound('creak', random.range(0.018, 0.036), at, {
              pan: random.range(-0.5, 0.5),
              rate: random.range(0.82, 1.1),
              lowpass: 2200,
            });
            return random.chance(0.3) ? random.range(1.2, 2.5) : random.range(11, 30);
          },
          this.tune(
            { low: 74, notes: [3, 6], gaps: [0.5, 1, 1, 1.5], rest: [13, 32] },
            (at, midi) =>
              this.sound('marimba', random.range(0.03, 0.045), at, {
                midi,
                lowpass: 2600,
                pan: 0.2,
              }),
          ),
        ),
      };
    },
    /** Ropes and beams give a little, and large pieces of cloth are turned over. */
    sails: () => {
      const { random } = this.mixer;
      const wind = this.loop('leaves', 700);
      return {
        loops: [wind],
        hold: (time) => wind.set(0.03 + 0.014 * Math.sin(time * 0.21), 0.42),
        acts: this.acts(
          (at) => {
            this.sound('creak', random.range(0.02, 0.038), at, {
              pan: random.range(-0.7, 0.7),
              rate: random.range(0.6, 0.85),
              lowpass: 1700,
            });
            return random.chance(0.35) ? random.range(1.4, 3) : random.range(8, 22);
          },
          (at) => {
            this.sound(random.chance(0.5) ? 'cloth-open' : 'cloth-close', 0.03, at, {
              pan: random.range(-0.3, 0.5),
              rate: random.range(0.5, 0.66),
              lowpass: 1500,
            });
            return random.range(13, 34);
          },
        ),
      };
    },
    /** Pumps hum, water runs from bed to bed, and the fish come up for a moment. */
    farm: () => {
      const { random } = this.mixer;
      const water = this.loop('canal', 1900);
      const pump = this.loop('wheel', 420);
      return {
        loops: [water, pump],
        hold: (time) => {
          water.set(0.034 + 0.006 * Math.sin(time * 0.19), 1.28 + 0.1 * Math.sin(time * 0.053));
          pump.set(0.026, 0.5);
        },
        acts: this.acts(
          (at) => {
            this.sound('cave-drop', random.range(0.014, 0.034), at, {
              pan: random.range(-0.8, 0.8),
              rate: random.range(1, 1.7),
              lowpass: 3200,
            });
            return random.chance(0.3) ? random.range(0.2, 0.5) : random.range(1.5, 5);
          },
          (at) => {
            this.sound('bubbles', random.range(0.02, 0.036), at, {
              pan: random.range(-0.5, 0.5),
              rate: random.range(0.8, 1.2),
              lowpass: 1500,
            });
            return random.range(6, 19);
          },
        ),
      };
    },
    /** The clockwork of the planets, and now and then a few tones as thin as starlight. */
    stars: () => {
      const { random } = this.mixer;
      return {
        loops: [],
        acts: this.acts(
          this.clock(1.6, 0.026, 0.7),
          this.tune({ low: 79, notes: [2, 5], gaps: [2, 3, 4], rest: [12, 30] }, (at, midi) =>
            this.sound('chime', random.range(0.012, 0.02), at, {
              midi,
              lowpass: 3800,
              pan: random.range(-0.6, 0.6),
            }),
          ),
        ),
      };
    },
    /** The furnace roars softly, somebody blows into the pipe, and glass touches glass. */
    glass: () => {
      const { random } = this.mixer;
      const fire = this.loop('fire', 1500);
      return {
        loops: [fire],
        hold: (time) => fire.set(0.085 + 0.012 * Math.sin(time * 0.17), 0.74),
        acts: this.acts(
          (at) => {
            this.sound('chiff', 0.02, at, { rate: random.range(0.34, 0.42), lowpass: 900 });
            return random.range(9, 24);
          },
          (at) => {
            const more = { pan: random.range(-0.7, 0.7), lowpass: random.range(3400, 5000) };
            this.sound('clink', random.range(0.012, 0.03), at, {
              ...more,
              rate: random.range(1.1, 1.45),
            });
            return random.range(5, 17);
          },
        ),
      };
    },
    /** Hangers slide along the rail, others give advice, and the sewing machine runs a seam. */
    swap: () => {
      const { random } = this.mixer;
      let stitches = 0;
      return {
        ...this.talk(0.026, 1.06, 0.95),
        acts: this.acts(
          (at) => {
            if (stitches === 0) stitches = random.int(14, 40);
            this.sound('pawl', 0.02 * random.range(0.8, 1), at, {
              pan: 0.35,
              rate: random.range(0.72, 0.76),
              lowpass: 1900,
            });
            stitches--;
            return stitches > 0 ? 0.085 : random.range(10, 27);
          },
          (at) => {
            this.sound('clink', random.range(0.01, 0.018), at, {
              pan: random.range(-0.7, 0.1),
              rate: random.range(1.5, 1.8),
              lowpass: 4200,
            });
            return random.range(6, 18);
          },
        ),
      };
    },
    /** The press: the bar creaks, the plate falls, and a sheet of paper is lifted off. */
    print: () => {
      const { random } = this.mixer;
      let sheets = 0;
      return {
        loops: [],
        acts: this.acts(
          (at) => {
            if (sheets === 0) sheets = random.int(3, 7);
            this.sound('creak', 0.022, at, { pan: -0.3, rate: 1.05, lowpass: 1900 });
            this.sound('beater', 0.05, at + 0.9, { pan: -0.3, rate: 0.8, lowpass: 1300 });
            this.sound('page', 0.05, at + 2.1, {
              pan: -0.1,
              rate: random.range(0.8, 0.95),
              lowpass: 3800,
            });
            sheets--;
            return sheets > 0 ? random.range(4.4, 5.2) : random.range(14, 34);
          },
          (at) => {
            // A letter is put to the others.
            this.sound('clink', random.range(0.008, 0.014), at, {
              pan: 0.45,
              rate: random.range(1.6, 1.9),
              lowpass: 3000,
            });
            return random.chance(0.6) ? random.range(0.7, 1.5) : random.range(6, 15);
          },
        ),
      };
    },
    /** An old record: the needle crackles, and somebody plucks a tune in the key of the city. */
    radio: () => {
      const { random } = this.mixer;
      const needle = this.loop('fire', 5200);
      return {
        loops: [needle],
        hold: (time) => needle.set(0.014 + 0.002 * Math.sin(time * 3.5), 1.75),
        acts: this.acts(
          this.tune(
            { low: 60, notes: [6, 11], gaps: [0.5, 0.5, 1, 1, 1.5], rest: [5, 13] },
            (at, midi) =>
              this.sound('pluck', random.range(0.034, 0.05), at, { midi, lowpass: 1900, pan: 0.2 }),
          ),
          (at) => {
            // Papers of the next broadcast, and a switch.
            this.sound('page', random.range(0.025, 0.045), at, {
              pan: random.range(-0.6, -0.1),
              rate: random.range(0.9, 1.1),
              lowpass: 3600,
            });
            if (random.chance(0.5))
              this.sound('pawl', 0.03, at + random.range(0.6, 1.4), { pan: -0.3, lowpass: 2600 });
            return random.range(9, 26);
          },
        ),
      };
    },
    /** The little railway goes round and rests, and a wooden toy tries its tune. */
    toys: () => {
      const { random } = this.mixer;
      let joints = 0;
      return {
        loops: [],
        acts: this.acts(
          this.clock(0.55, 0.014, 1.5),
          (at) => {
            if (joints === 0) joints = random.int(14, 30);
            for (const late of [0, 0.13])
              this.sound('pawl', 0.026, at + late, {
                pan: Math.sin(joints * 0.45) * 0.6,
                rate: 1.02,
                lowpass: 2400,
              });
            joints--;
            return joints > 0 ? 0.92 : random.range(16, 38);
          },
          this.tune({ low: 79, notes: [3, 7], gaps: [0.5, 0.5, 1], rest: [18, 44] }, (at, midi) =>
            this.sound('marimba', 0.022, at, { midi, lowpass: 3200, pan: -0.3 }),
          ),
        ),
      };
    },
    /** The air from the gate moves the cherry tree, and sometimes a few of the porcelain birds. */
    grove: () => {
      const { music } = this;
      const { random } = this.mixer;
      const leaves = this.loop('leaves', 3200);
      return {
        loops: [leaves],
        hold: (time) => {
          const air = 0.55 + 0.3 * Math.sin(time * 0.19) + 0.25 * Math.sin(time * 0.083 + 1);
          leaves.set(0.034 * clamp(air, 0.12, 1), 0.8);
        },
        acts: this.acts((at) => {
          const birds = random.int(2, 5);
          const pan = random.range(-0.5, 0.3);
          let tone = random.int(0, 4);
          let start = at;
          for (let i = 0; i < birds; i++) {
            // They hang in the harmony of the moment.
            const midi = chordTone(music.chord, 86, tone);
            this.sound('porcelain', random.range(0.01, 0.024), start, {
              pan: pan + i * 0.08,
              rate: 2 ** ((midi - PORCELAIN) / 12),
              lowpass: 6500,
            });
            tone = clamp(tone + random.pick([-2, -1, 1, 2]), 0, 5);
            start += random.range(0.16, 0.6);
          }
          return start - at + random.range(9, 26);
        }),
      };
    },
    /** Water falls from the pipe into the upper bowl, into the lower one, and into the pool. */
    spring: () => {
      const { random } = this.mixer;
      // The same water three times. Every step is wider, and sounds slower and deeper.
      const steps = (
        [
          [4800, 0.013, 1.5],
          [3400, 0.019, 1.08],
          [2100, 0.029, 0.72],
        ] as const
      ).map(([cutoff, level, rate]) => ({ water: this.loop('fountain', cutoff), level, rate }));
      return {
        loops: steps.map(({ water }) => water),
        hold: (time) => {
          for (const [i, { water, level, rate }] of steps.entries()) {
            const drift = Math.sin(time * (0.23 - 0.05 * i) + i * 2);
            water.set(level * (1 + 0.15 * drift), rate * (1 + 0.03 * drift));
          }
        },
        acts: this.acts((at) => {
          this.sound('cave-drop', random.range(0.012, 0.03), at, {
            pan: random.range(-0.5, 0.5),
            rate: random.range(0.8, 1.4),
            lowpass: 3200,
          });
          return random.range(1.5, 7);
        }),
      };
    },
    /** Behind the wall, somebody weaves a few rows and then looks at the pattern for a while. */
    loom: () => {
      const { random } = this.mixer;
      let rows = 0;
      let side = 1;
      return {
        loops: [],
        acts: this.acts((at) => {
          if (rows === 0) rows = random.int(7, 15);
          side = -side;
          const more = { lowpass: 1500, rate: random.range(0.95, 1.05) };
          this.sound('shuttle', random.range(0.035, 0.05), at, { ...more, pan: 0.12 * side });
          const beat = at + random.range(0.52, 0.56);
          this.sound('beater', random.range(0.08, 0.098), beat, more);
          // The second beat makes the cloth firm.
          if (random.chance(0.3)) this.sound('beater', 0.06, beat + 0.27, more);
          rows--;
          return rows > 0 ? random.range(1.22, 1.34) : random.range(17, 42);
        }),
      };
    },
  };

  /** People who talk. Two groups take turns, or the same laugh would come back all the time. */
  private talk(level: number, ...rates: [number, number]): Required<Pick<Bed, 'loops' | 'hold'>> {
    const loops = [this.loop('voices', 800), this.loop('voices', 700)] as const;
    return {
      loops: [...loops],
      hold: (time, life) => {
        const turn = 0.5 + 0.4 * Math.sin(time * 0.071);
        loops[0].set(level * life * Math.sqrt(turn), rates[0]);
        loops[1].set(level * life * Math.sqrt(1 - turn), rates[1]);
      },
    };
  }

  /** A few notes one after another, always in the harmony and on the beat of the music. */
  private tune(
    {
      low,
      notes,
      gaps,
      rest,
    }: Record<'notes' | 'rest', [number, number]> & {
      low: number;
      gaps: readonly number[];
    },
    play: (at: number, midi: number, gap: number) => void,
  ): Act {
    const { music, own } = this;
    const { random } = own;
    let left = 0;
    let tone = 0;
    let first = true;
    return (at) => {
      // Who has just come in hears the room first. And without music, nobody plays.
      if (first || own.musicVolume < 0.02) {
        first = false;
        left = 0;
        return random.range(4, 12);
      }
      if (left === 0) {
        left = random.int(...notes);
        tone = random.int(1, 3);
      }
      const gap = BEAT * random.pick(gaps);
      play(at, chordTone(music.chord, low, tone), gap);
      left--;
      tone = clamp(tone + random.pick([-2, -1, 1, 1, 2]), 0, 5);
      return music.beatFrom(at + (left > 0 ? gap : random.range(...rest))) - at;
    };
  }

  /** Tick, tock. It is exact, because everybody hears a clock that isn't. */
  private clock(seconds: number, gain: number, rate: number): Act {
    let variant = 0;
    return (at) => {
      variant = 1 - variant;
      this.sound('clock', gain, at, { variant, rate, pan: -0.4, lowpass: 2600 });
      return seconds;
    };
  }
}
