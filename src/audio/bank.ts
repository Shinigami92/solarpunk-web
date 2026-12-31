import { Random } from '../world/random.ts';
import {
  bubble,
  burst,
  decayFactor,
  ensemble,
  Filter,
  finish,
  loop,
  midiToFrequency,
  mix,
  pluck,
  scale,
  silence,
  strike,
  toPeak,
  wander,
  whistle,
  type Mode,
  type Point,
  type Samples,
} from './dsp.ts';

/** A sound that is calculated once. Every variant becomes one buffer with one or two channels. */
export interface Recipe {
  name: string;
  /** Sample rate, or 0 for the rate of the audio context. */
  rate: number;
  variants: number;
  /** Pitches of the variants, for instruments. */
  notes?: readonly number[];
  render(random: Random, rate: number, variant: number): Samples[];
}

const FULL = 44100;
const HALF = 24000;

const recipes: Recipe[] = [];
const add = (
  name: string,
  rate: number,
  variants: number,
  render: (random: Random, rate: number, variant: number) => Samples[],
): void => {
  recipes.push({ name, rate, variants, render });
};
const instrument = (
  name: string,
  rate: number,
  notes: readonly number[],
  render: (random: Random, rate: number, frequency: number, midi: number) => Samples[],
): void => {
  recipes.push({
    name,
    rate,
    notes,
    variants: notes.length,
    render: (random, r, variant) =>
      render(random, r, midiToFrequency(notes[variant]!), notes[variant]!),
  });
};

/** Shifts all modes of a struck object a little, so that no two objects are the same. */
const detune = (modes: readonly Mode[], random: Random, amount: number): Mode[] =>
  modes.map(([f, a, d]) => [
    f * (1 + random.range(-amount, amount)),
    a * random.range(0.75, 1.2),
    d * random.range(0.85, 1.15),
  ]);

const ratios = (base: number, modes: readonly Mode[]): Mode[] =>
  modes.map(([f, a, d]) => [f * base, a, d]);

/** Many small impacts, as in gravel, leaves or a shaker. */
function grains(
  out: Samples,
  rate: number,
  random: Random,
  count: number,
  place: (share: number) => number,
  frequency: readonly [number, number],
  decay: number,
  gain: number,
): void {
  for (let i = 0; i < count; i++) {
    const f = frequency[0] * (frequency[1] / frequency[0]) ** random.next();
    burst(out, rate, random, {
      at: place(random.next()),
      frequency: f,
      q: 1.6,
      attack: 0.0006,
      decay: decay * random.range(0.6, 1.5),
      gain: gain * random.next() ** 2.2,
    });
  }
}

// Footsteps: the heel lands, the foot rolls, the toe pushes off.

add('step-stone', FULL, 6, (random, rate) => {
  const out = silence(0.34, rate);
  const toe = random.range(0.075, 0.105);
  // Leather on stone: a dry knock with a clear middle, and very little bass.
  strike(out, rate, detune(STONE, random, 0.12), 0.002, 0.34, 0.0018);
  burst(out, rate, random, { at: 0.001, frequency: 1250, q: 0.7, decay: 0.05, gain: 1.5 });
  burst(out, rate, random, { at: 0.002, frequency: 3100, q: 0.7, decay: 0.028, gain: 0.8 });
  strike(out, rate, detune(STONE, random, 0.12), toe, 0.1, 0.003);
  burst(out, rate, random, { at: toe, frequency: 1700, q: 0.7, decay: 0.055, gain: 0.6 });
  burst(out, rate, random, {
    at: toe - 0.03,
    frequency: 3600,
    q: 0.5,
    attack: 0.035,
    decay: 0.11,
    gain: 0.16,
  });
  grains(out, rate, random, 7, (t) => 0.01 + t * 0.15, [2500, 6000], 0.012, 0.35);
  return finish([out], rate);
});
const STONE: readonly Mode[] = [
  [104, 0.8, 0.08],
  [236, 0.8, 0.06],
  [505, 0.6, 0.045],
  [980, 0.4, 0.035],
];

add('step-gravel', FULL, 6, (random, rate) => {
  const out = silence(0.42, rate);
  const toe = random.range(0.12, 0.16);
  strike(out, rate, [[80, 1, 0.09]], 0.004, 0.22, 0.005);
  const roll = (t: number): number =>
    random.chance(0.6) ? 0.004 + t ** 1.8 * 0.11 : toe + (t - 0.4) * 0.11;
  grains(out, rate, random, 95, roll, [1300, 6500], 0.022, 1);
  grains(out, rate, random, 26, roll, [600, 1500], 0.03, 0.9);
  return finish([out], rate);
});

add('step-grass', FULL, 6, (random, rate) => {
  const out = silence(0.4, rate);
  const toe = random.range(0.11, 0.15);
  strike(
    out,
    rate,
    [
      [72, 1, 0.1],
      [131, 0.6, 0.07],
    ],
    0.006,
    0.12,
    0.01,
  );
  const soft = { kind: 'lowpass', q: 0.6 } as const;
  burst(out, rate, random, {
    ...soft,
    at: 0.002,
    frequency: 620,
    attack: 0.016,
    decay: 0.16,
    gain: 0.85,
  });
  burst(out, rate, random, {
    ...soft,
    at: toe,
    frequency: 900,
    attack: 0.03,
    decay: 0.17,
    gain: 0.32,
  });
  grains(out, rate, random, 75, (t) => 0.008 + t * 0.27, [700, 2400], 0.035, 0.2);
  return finish([out], rate);
});

const WOOD: readonly Mode[] = [
  [112, 0.7, 0.15],
  [196, 0.85, 0.13],
  [305, 0.75, 0.11],
  [470, 0.55, 0.085],
  [735, 0.32, 0.06],
  [1180, 0.16, 0.04],
];
add('step-sand', FULL, 6, (random, rate) => {
  const out = silence(0.42, rate);
  strike(out, rate, [[64, 1, 0.08]], 0.008, 0.07, 0.012);
  // Grains give way below the heel, then the toes push some of them back.
  const dry = { kind: 'bandpass', q: 0.5 } as const;
  burst(out, rate, random, {
    ...dry,
    at: 0.004,
    frequency: 1100,
    attack: 0.03,
    decay: 0.13,
    gain: 0.5,
  });
  burst(out, rate, random, {
    ...dry,
    at: random.range(0.13, 0.17),
    frequency: 1700,
    attack: 0.04,
    decay: 0.15,
    gain: 0.34,
  });
  grains(out, rate, random, 170, (t) => 0.01 + t * 0.32, [1700, 4800], 0.022, 0.1);
  return finish([out], rate);
});

add('step-wood', FULL, 6, (random, rate) => {
  const out = silence(0.42, rate);
  const toe = random.range(0.085, 0.12);
  const board = detune(WOOD, random, 0.07);
  strike(out, rate, board, 0.002, 0.45, 0.002);
  burst(out, rate, random, { at: 0.001, frequency: 1000, q: 0.7, decay: 0.035, gain: 0.95 });
  strike(out, rate, board, toe, 0.18, 0.003);
  burst(out, rate, random, { at: toe, frequency: 1500, q: 0.7, decay: 0.035, gain: 0.35 });
  return finish([out], rate);
});

const GRATING: readonly Mode[] = [
  [152, 0.4, 0.12],
  [246, 0.6, 0.2],
  [431, 0.6, 0.26],
  [742, 0.55, 0.24],
  [1190, 0.42, 0.2],
  [1870, 0.28, 0.16],
  [2830, 0.16, 0.11],
];
add('step-metal', FULL, 6, (random, rate) => {
  const out = silence(0.5, rate);
  const toe = random.range(0.085, 0.115);
  const plate = detune(GRATING, random, 0.05);
  strike(out, rate, plate, 0.002, 0.5, 0.002);
  burst(out, rate, random, { at: 0.001, frequency: 1900, q: 0.7, decay: 0.03, gain: 0.35 });
  strike(out, rate, plate, toe, 0.2, 0.003);
  strike(out, rate, plate, toe + random.range(0.03, 0.05), 0.06, 0.002);
  burst(out, rate, random, { at: toe, frequency: 2600, q: 0.7, decay: 0.03, gain: 0.12 });
  return finish([out], rate);
});

// Movement

/** Noise that swells and moves in pitch, like cloth in the air. */
function sweep(
  out: Samples,
  rate: number,
  random: Random,
  from: number,
  to: number,
  shape: (t: number) => number,
  q: number,
  gain: number,
): void {
  let low = 0;
  let band = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length;
    const f = 2 * Math.sin((Math.PI * Math.min(from * (to / from) ** t, rate / 7)) / rate);
    low += f * band;
    band += f * (random.next() * 2 - 1 - low - band / q);
    out[i]! += band * shape(t) * gain;
  }
}

const hump =
  (middle: number, width: number) =>
  (t: number): number =>
    Math.exp(-(((t - middle) / width) ** 2)) * Math.min(1, t * 12, (1 - t) * 8);

add('jump', FULL, 3, (random, rate) => {
  const out = silence(0.36, rate);
  sweep(out, rate, random, 420, 1300, hump(0.32, 0.22), 1.1, 0.3);
  burst(out, rate, random, { frequency: 950, q: 0.6, attack: 0.006, decay: 0.06, gain: 0.5 });
  strike(out, rate, [[96, 1, 0.08]], 0.002, 0.3, 0.004);
  return finish([out], rate);
});

add('land', FULL, 4, (random, rate) => {
  const out = silence(0.5, rate);
  const body = detune(
    [
      [58, 1, 0.22],
      [97, 0.7, 0.14],
      [171, 0.35, 0.09],
    ],
    random,
    0.08,
  );
  strike(out, rate, body, 0.002, 0.42, 0.005);
  burst(out, rate, random, { kind: 'lowpass', frequency: 900, decay: 0.11, gain: 1.3 });
  burst(out, rate, random, { at: 0.03, frequency: 1700, q: 0.6, decay: 0.07, gain: 0.8 });
  grains(out, rate, random, 16, (t) => 0.02 + t * 0.16, [1500, 4500], 0.02, 0.22);
  return finish([out], rate);
});

add('splash', FULL, 2, (random, rate) => {
  const out = silence(1.9, rate);
  strike(
    out,
    rate,
    [
      [62, 1, 0.3],
      [105, 0.6, 0.2],
    ],
    0.01,
    0.5,
    0.012,
  );
  burst(out, rate, random, {
    kind: 'lowpass',
    frequency: 2400,
    attack: 0.02,
    decay: 0.4,
    gain: 0.55,
  });
  burst(out, rate, random, { at: 0.05, frequency: 3800, attack: 0.06, decay: 1, gain: 0.16 });
  for (let i = 0; i < 120; i++) {
    const t = random.next() ** 1.7;
    const f = 280 * 7 ** random.next() * (1 + t * 0.6);
    bubble(out, rate, 0.05 + t * 1.6, f, 0.2 * (1 - t * 0.8) * random.next(), 0.35);
  }
  return finish([out], rate, 0.85, 0.2);
});

add('cloth-open', FULL, 2, (random, rate) => {
  const out = silence(0.95, rate);
  sweep(out, rate, random, 260, 1500, hump(0.3, 0.26), 1, 0.5);
  // The sail snaps tight and flutters.
  for (let i = 0; i < 5; i++) {
    burst(out, rate, random, {
      at: 0.13 + i * 0.045 + random.range(0, 0.012),
      kind: 'lowpass',
      frequency: 1900 - i * 230,
      attack: 0.003,
      decay: 0.06,
      gain: 0.75 * 0.62 ** i,
    });
  }
  strike(
    out,
    rate,
    [
      [84, 1, 0.2],
      [140, 0.5, 0.13],
    ],
    0.13,
    0.45,
    0.006,
  );
  return finish([out], rate);
});

add('cloth-close', FULL, 2, (random, rate) => {
  const out = silence(0.6, rate);
  sweep(out, rate, random, 1100, 300, hump(0.25, 0.22), 1, 0.35);
  for (let i = 0; i < 4; i++) {
    burst(out, rate, random, {
      at: 0.04 + i * 0.075 + random.range(0, 0.02),
      kind: 'lowpass',
      frequency: 1300 - i * 180,
      attack: 0.006,
      decay: 0.07,
      gain: 0.45 * 0.7 ** i,
    });
  }
  return finish([out], rate);
});

/** One turn of a bicycle hub: a pawl that falls into teeth which are never quite even. */
add('freewheel', FULL, 1, (random, rate) => {
  const clicks = 26;
  const spacing = 1 / 26;
  const out = silence(clicks * spacing, rate);
  for (let i = 0; i < clicks; i++) {
    const at = i * spacing + random.range(0.001, 0.004);
    const level = random.range(0.6, 1);
    burst(out, rate, random, { at, frequency: 3600, q: 1.2, decay: 0.008, gain: 0.5 * level });
    const hub: Mode[] = [
      [1320, 0.22, 0.018],
      [2480, 0.3, 0.014],
      [4150, 0.18, 0.01],
    ];
    strike(out, rate, detune(hub, random, 0.04), at, level, 0.0006);
  }
  return finish([out], rate, 0.7, 0.002);
});

/** Partials of a small steel bell. Each comes as a pair that beats slowly. */
const bell = (base: number, random: Random): Mode[] =>
  (
    [
      [1, 1, 1.5],
      [1.52, 0.28, 0.9],
      [2.36, 0.5, 0.8],
      [3.42, 0.22, 0.5],
      [4.7, 0.1, 0.3],
    ] as const
  ).flatMap(([ratio, amplitude, decay]): Mode[] => [
    [base * ratio, amplitude, decay],
    [base * ratio * (1 + random.range(0.002, 0.005)), amplitude * 0.6, decay * 0.9],
  ]);

add('bicycle-bell', FULL, 2, (random, rate) => {
  const out = silence(1.9, rate);
  const cup = bell(1980, random);
  // The thumb lever drives the striker twice around: drring-drring.
  let at = 0.004;
  for (let ring = 0; ring < 2; ring++) {
    for (let i = 0; i < 6; i++) {
      strike(out, rate, cup, at, 0.2 * (1 - i * 0.09) * random.range(0.8, 1), 0.0008);
      burst(out, rate, random, { at, frequency: 5200, q: 1, decay: 0.006, gain: 0.1 });
      at += 0.042 + i * 0.0025 + random.range(0, 0.004);
    }
    at += 0.09;
  }
  return finish([out], rate, 0.85, 0.25);
});

add('tram-bell', FULL, 1, (random, rate) => {
  const out = silence(2.8, rate);
  const cup = bell(784, random).map(([f, a, d]): Mode => [f, a, d * 1.6]);
  for (const [at, gain] of [
    [0.003, 1],
    [0.3, 0.8],
  ] as const) {
    strike(out, rate, cup, at, 0.4 * gain, 0.0016);
    burst(out, rate, random, { at, frequency: 2600, q: 1, decay: 0.012, gain: 0.25 * gain });
  }
  return finish([out], rate, 0.85, 0.4);
});

// Puzzles

add('mirror', FULL, 2, (random, rate) => {
  // A heavy glass on a bearing: a low roll, then it rests and rings softly.
  const out = silence(1.7, rate);
  const roll = silence(0.62, rate);
  sweep(roll, rate, random, 170, 260, hump(0.45, 0.32), 2.2, 0.5);
  mix(out, roll);
  for (let i = 0; i < 9; i++) {
    const at = 0.05 + i * 0.058 + random.range(0, 0.008);
    strike(
      out,
      rate,
      detune(
        [
          [310, 0.6, 0.05],
          [742, 0.35, 0.035],
        ],
        random,
        0.05,
      ),
      at,
      0.13,
    );
  }
  strike(
    out,
    rate,
    [
      [118, 1, 0.16],
      [236, 0.5, 0.1],
    ],
    0.62,
    0.45,
    0.003,
  );
  const glass: Mode[] = [
    [1174, 0.3, 1.1],
    [1180, 0.2, 1],
    [2637, 0.14, 0.7],
    [4380, 0.05, 0.4],
  ];
  strike(out, rate, detune(glass, random, 0.002), 0.625, 0.6, 0.002);
  return finish([out], rate, 0.85, 0.2);
});

add('clamp', FULL, 2, (random, rate) => {
  const out = silence(1.3, rate);
  const iron: Mode[] = [
    [196, 0.5, 0.25],
    [347, 0.5, 0.35],
    [563, 0.5, 0.45],
    [1021, 0.45, 0.4],
    [1694, 0.3, 0.3],
    [2870, 0.18, 0.18],
  ];
  strike(out, rate, detune(iron, random, 0.03), 0.004, 0.25, 0.002);
  burst(out, rate, random, { frequency: 2300, decay: 0.03, gain: 0.3 });
  // The spring lets go, then the jaw falls open.
  const spring = silence(0.35, rate);
  whistle(
    spring,
    rate,
    0,
    [
      [0, 420, 0],
      [0.02, 520, 0.12],
      [0.3, 760, 0],
    ],
    0.4,
  );
  mix(out, spring, 0.09 * rate);
  strike(out, rate, detune(iron, random, 0.03), 0.23, 0.5, 0.002);
  strike(out, rate, [[82, 1, 0.22]], 0.23, 0.6, 0.004);
  burst(out, rate, random, { at: 0.23, frequency: 1500, decay: 0.05, gain: 0.4 });
  return finish([out], rate, 0.85, 0.1);
});

add('turbine-turn', FULL, 1, (random, rate) => {
  const out = silence(2.3, rate);
  // Old bearings groan while the head turns: a slow stick and slip through a big steel body.
  const body = [new Filter('bandpass', rate, 138, 9), new Filter('bandpass', rate, 292, 8)];
  const upper = new Filter('bandpass', rate, 640, 5);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const pull = Math.sin(Math.min(1, t / 1.55) * Math.PI) ** 0.8;
    phase += (34 + 16 * pull + random.range(-9, 9)) / rate;
    let slip = random.range(-0.03, 0.03);
    if (phase >= 1) {
      phase -= 1;
      slip = random.range(0.6, 1);
    }
    slip *= pull;
    out[i] = body[0]!.next(slip) * 2.4 + body[1]!.next(slip) * 1.5 + upper.next(slip) * 0.6;
  }
  strike(
    out,
    rate,
    [
      [73, 1, 0.5],
      [147, 0.5, 0.35],
      [311, 0.2, 0.3],
    ],
    1.55,
    0.16,
    0.005,
  );
  const air = silence(2.3, rate);
  sweep(air, rate, random, 240, 700, hump(0.7, 0.24), 1.2, 0.05);
  mix(out, air);
  return finish([out], rate, 0.85, 0.3);
});

add('sluice', FULL, 2, (random, rate) => {
  const out = silence(2.4, rate);
  const gate = detune(WOOD, random, 0.05);
  for (let i = 0; i < 5; i++) {
    const at = 0.01 + i * 0.105 + random.range(0, 0.012);
    strike(out, rate, gate, at, 0.3, 0.002);
    strike(
      out,
      rate,
      [
        [930, 0.3, 0.05],
        [1710, 0.2, 0.03],
      ],
      at,
      0.3,
      0.001,
    );
  }
  const gush = silence(2, rate);
  sweep(gush, rate, random, 500, 1100, hump(0.3, 0.3), 0.7, 0.26);
  for (let i = 0; i < 170; i++) {
    const t = random.next();
    const f = 260 * 6 ** random.next();
    bubble(gush, rate, 0.1 + t * 1.75, f, 0.13 * random.next() * (1 - t * 0.7), 0.25);
  }
  mix(out, gush, 0.38 * rate);
  return finish([out], rate, 0.85, 0.3);
});

add('switch', FULL, 2, (random, rate) => {
  const out = silence(1.1, rate);
  const rail: Mode[] = [
    [124, 1, 0.2],
    [271, 0.5, 0.25],
    [612, 0.4, 0.4],
    [1290, 0.25, 0.45],
    [2210, 0.12, 0.3],
  ];
  strike(out, rate, detune(rail, random, 0.03), 0.003, 0.3, 0.002);
  burst(out, rate, random, { frequency: 1600, decay: 0.03, gain: 0.25 });
  const slide = silence(0.2, rate);
  sweep(slide, rate, random, 900, 1700, hump(0.5, 0.3), 1.4, 0.1);
  mix(out, slide, 0.06 * rate);
  strike(out, rate, detune(rail, random, 0.03), 0.25, 0.6, 0.002);
  burst(out, rate, random, { at: 0.25, frequency: 1200, decay: 0.05, gain: 0.45 });
  return finish([out], rate, 0.85, 0.1);
});

add('wagon-roll', FULL, 1, (random, rate) => {
  const out = silence(6, rate);
  // The hum of steel on steel, with a joint in the rail every now and then.
  burst(out, rate, random, {
    kind: 'lowpass',
    frequency: 190,
    q: 0.7,
    attack: 0.5,
    decay: 9,
    gain: 0.9,
  });
  burst(out, rate, random, {
    kind: 'bandpass',
    frequency: 640,
    q: 2.4,
    attack: 0.6,
    decay: 9,
    gain: 0.12,
  });
  const joint: Mode[] = [
    [96, 1, 0.12],
    [238, 0.5, 0.12],
    [905, 0.2, 0.1],
  ];
  for (let at = 0.3; at < 5.6; at += 0.62) {
    strike(out, rate, detune(joint, random, 0.04), at, 0.24, 0.003);
    strike(out, rate, detune(joint, random, 0.04), at + 0.13, 0.17, 0.003);
  }
  return finish([out], rate, 0.8, 0.2);
});

add('buffers', FULL, 3, (random, rate) => {
  const out = silence(1.2, rate);
  const iron: Mode[] = [
    [88, 1, 0.2],
    [211, 0.7, 0.3],
    [498, 0.45, 0.35],
    [1130, 0.25, 0.4],
    [2040, 0.12, 0.25],
  ];
  strike(out, rate, detune(iron, random, 0.03), 0.004, 0.75, 0.003);
  burst(out, rate, random, { frequency: 900, decay: 0.05, gain: 0.35 });
  strike(out, rate, detune(iron, random, 0.03), random.range(0.1, 0.14), 0.3, 0.003);
  return finish([out], rate, 0.8, 0.1);
});

add('bubbles', FULL, 4, (random, rate) => {
  const out = silence(1.1, rate);
  for (let i = 0; i < 9; i++) {
    const at = random.range(0, 0.75);
    const low = random.range(260, 760);
    // A bubble gets smaller on its way up, so its tone rises.
    whistle(
      out,
      rate,
      at,
      [
        [0, low, 0],
        [0.012, low * 1.1, random.range(0.15, 0.5)],
        [random.range(0.06, 0.13), low * random.range(1.5, 2.1), 0],
      ],
      0.02,
    );
  }
  return finish([out], rate, 0.7, 0.05);
});

add('vine', FULL, 3, (random, rate) => {
  // Leaves unfold and a stem stretches.
  const out = silence(1.3, rate);
  grains(out, rate, random, 130, (t) => 0.02 + t ** 0.8 * 1.1, [1800, 6000], 0.028, 0.5);
  grains(out, rate, random, 45, (t) => 0.02 + t * 0.9, [500, 1400], 0.05, 0.6);
  const body = new Filter('bandpass', rate, random.range(420, 520), 6);
  let phase = 0;
  for (let i = 0; i < 0.75 * rate; i++) {
    const t = i / (0.75 * rate);
    phase += (45 + 75 * t + random.range(-12, 12)) / rate;
    let slip = 0;
    if (phase >= 1) {
      phase -= 1;
      slip = Math.sin(t * Math.PI) * 0.7;
    }
    out[i]! += body.next(slip);
  }
  for (let i = 0; i < out.length; i++) out[i]! *= Math.min(1, (i / rate) * 9);
  return finish([out], rate, 0.85, 0.35);
});

add('tick', FULL, 2, (random, rate) => {
  const out = silence(0.14, rate);
  const block: Mode[] = [
    [880, 1, 0.05],
    [1760, 0.35, 0.03],
    [2950, 0.12, 0.018],
  ];
  strike(out, rate, detune(block, random, 0.01), 0.001, 0.5, 0.0016);
  burst(out, rate, random, { frequency: 2400, decay: 0.008, gain: 0.15 });
  return finish([out], rate);
});

/** Leaves and buds that open in a wave: four seconds that become wider and brighter. */
add('growth', 32000, 1, (random, rate) =>
  finish(
    [0, 1].map(() => {
      const out = silence(4.6, rate);
      const swell = (t: number): number => Math.sin(Math.min(1, t * 1.25) ** 0.9 * Math.PI) ** 1.5;
      sweep(out, rate, random, 260, 3400, swell, 0.8, 0.3);
      grains(out, rate, random, 620, (t) => 0.15 + t ** 0.62 * 4, [1100, 7000], 0.035, 0.42);
      for (let i = 0; i < 46; i++) {
        const t = random.next() ** 0.8;
        bubble(out, rate, 0.2 + t * 3.4, 380 + t * 1500 + random.range(0, 500), 0.1, 0.5);
      }
      return out;
    }),
    rate,
    0.85,
    0.8,
  ),
);

// Instruments

const falling = (count: number, slope: number, shape: (i: number) => number): number[] =>
  Array.from({ length: count }, (_, i) => shape(i + 1) / (i + 1) ** slope);

instrument('pad', HALF, [38, 43, 48, 53, 58, 63, 68], (random, rate, frequency) => {
  // Strings with a hint of voices: a broad resonance around 600 Hz.
  const tone = falling(16, 1.55, (n) => {
    const f = frequency * n;
    return (n % 2 === 0 ? 0.8 : 1) * (1 + 1.1 * Math.exp(-(((f - 620) / 260) ** 2)));
  });
  const data = ensemble(2 ** 17, rate, random, { frequency, harmonics: tone, width: 17 });
  return [toPeak(data, 0.8)];
});

instrument('flute', HALF, [66, 70, 74, 78, 82], (random, rate, frequency) => {
  const data = ensemble(2 ** 16, rate, random, {
    frequency,
    harmonics: [1, 0.42, 0.2, 0.06, 0.035, 0.012],
    width: 2.2,
    // Air noise around the tone, but nothing below it.
    breath: (f) =>
      Math.min(1, (f / frequency) ** 3) *
      (0.0055 * Math.exp(-(((f - frequency * 1.6) / (frequency * 1.3)) ** 2)) +
        0.0014 * Math.exp(-(((f - 3400) / 2200) ** 2))),
  });
  return [toPeak(data, 0.8)];
});

add('chiff', FULL, 3, (random, rate) => {
  // Breath that hits the edge of a flute before the tone speaks.
  const out = silence(0.16, rate);
  burst(out, rate, random, { frequency: 1900, q: 1.1, attack: 0.012, decay: 0.11, gain: 0.8 });
  burst(out, rate, random, { frequency: 4200, q: 0.8, attack: 0.006, decay: 0.06, gain: 0.3 });
  return finish([out], rate);
});

const HARP = [45, 49, 53, 57, 61, 65, 69, 73, 77, 81, 85];
instrument('pluck', FULL, HARP, (random, rate, frequency, midi) => {
  const seconds = midi < 60 ? 2.6 : midi < 74 ? 2 : 1.5;
  const string = pluck(rate, random, {
    frequency,
    seconds,
    decay: 4.6 - (midi - 45) * 0.065,
    brightness: 0.42,
  });
  // A wooden body gives the strings warmth.
  const body = [new Filter('bandpass', rate, 205, 1.6), new Filter('bandpass', rate, 430, 1.8)];
  const out = string.map((x) => x * 0.7 + body[0]!.next(x) * 0.9 + body[1]!.next(x) * 0.6);
  burst(out, rate, random, { frequency: 700, q: 0.8, decay: 0.03, gain: 0.07 });
  return finish([out], rate, 0.85, 0.5);
});

const MALLETS = [57, 61, 65, 69, 73, 77, 81, 85, 89];
instrument('marimba', FULL, MALLETS, (random, rate, frequency, midi) => {
  const out = silence(1.5, rate);
  const sustain = 1.5 - (midi - 57) * 0.028;
  const bar: Mode[] = [
    [1, 1, sustain],
    [1.0015, 0.35, sustain * 0.8],
    [3.95, 0.2, sustain * 0.22],
    [9.4, 0.06, sustain * 0.09],
  ];
  strike(out, rate, ratios(frequency, bar), 0.001, 0.5, 0.0022);
  burst(out, rate, random, { kind: 'lowpass', frequency: 850, decay: 0.03, gain: 0.16 });
  return finish([out], rate, 0.85, 0.3);
});

instrument('glass', FULL, [74, 79, 84, 89, 94], (random, rate, frequency) => {
  // Soft glass bells for everything that rewards.
  const out = silence(2.4, rate);
  const bowl: Mode[] = [
    [1, 1, 2.1],
    [1.0022, 0.6, 1.9],
    [2.0, 0.22, 1.2],
    [2.76, 0.16, 0.7],
    [5.4, 0.05, 0.3],
  ];
  strike(out, rate, ratios(frequency, bowl), 0.001, 0.5, 0.004);
  burst(out, rate, random, { frequency: 3000, q: 0.7, decay: 0.02, gain: 0.03 });
  return finish([out], rate, 0.85, 0.6);
});

instrument('bass', HALF, [35, 40, 45, 50], (random, rate, frequency) => {
  const string = pluck(rate, random, {
    frequency,
    seconds: 2.4,
    decay: 3.2,
    brightness: 0.06,
    position: 0.38,
  });
  const out = new Filter('lowpass', rate, 480, 0.7).run(string);
  const tone: Mode[] = [
    [1, 1, 2.2],
    [2, 0.3, 1.4],
    [3, 0.12, 0.8],
  ];
  const body = silence(2.4, rate);
  strike(body, rate, ratios(frequency, tone), 0, 0.4, 0.012);
  finish([out], rate, 0.4);
  mix(out, body, 0, 1);
  return finish([out], rate, 0.85, 0.4);
});

instrument('chime', FULL, [74, 81, 88], (random, rate, frequency) => {
  // A free tube: its overtones are far from harmonic, which gives the silvery sound.
  const out = silence(3.2, rate);
  const tube: Mode[] = [
    [1, 0.8, 3],
    [1.0016, 0.45, 2.7],
    [2.756, 0.5, 1.6],
    [5.404, 0.2, 0.7],
    [8.93, 0.06, 0.3],
  ];
  strike(out, rate, ratios(frequency, tube), 0.001, 0.4, 0.0016);
  burst(out, rate, random, { frequency: 4200, decay: 0.01, gain: 0.05 });
  return finish([out], rate, 0.85, 0.9);
});

add('drum', FULL, 6, (random, rate, variant) => {
  // Hand drum: 0 and 1 are the open bass, 2 and 3 the edge, 4 and 5 a slap.
  const kind = variant >> 1;
  const out = silence(0.8, rate);
  const base = [88, 146, 205][kind]! * random.range(0.98, 1.02);
  let phase = 0;
  const fall = [0.42, 0.24, 0.16][kind]!;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    phase += (Math.PI * 2 * base * (1 + 0.35 * Math.exp(-t * 38))) / rate;
    out[i] = Math.sin(phase) * Math.exp((-6.9 * t) / fall) * Math.min(1, t / 0.003);
  }
  const skin = detune(
    [
      [1.59, 0.35, 0.16],
      [2.14, 0.22, 0.12],
      [2.65, 0.14, 0.08],
    ],
    random,
    0.02,
  );
  strike(out, rate, ratios(base, skin), 0, 1, 0.002);
  burst(out, rate, random, {
    frequency: 700 + kind * 650,
    q: 0.7,
    decay: 0.045,
    gain: 0.3 + kind * 0.15,
  });
  return finish([out], rate, 0.85, 0.1);
});

add('shaker', FULL, 4, (random, rate) => {
  const out = silence(0.16, rate);
  const push = (t: number): number => 0.004 + (random.chance(0.75) ? 0.045 : 0.09) * t ** 0.6;
  grains(out, rate, random, 85, push, [4200, 8500], 0.02, 0.6);
  return finish([out], rate, 0.85, 0.03);
});

// Living things

const tail = (seconds: number, rate: number, render: (out: Samples) => void): Samples[] => {
  const out = silence(seconds, rate);
  render(out);
  return finish([out], rate, 0.8, 0.02);
};

add('bird-blackbird', FULL, 4, (random, rate) =>
  tail(2.5, rate, (out) => {
    // Slow, full flute notes, then a hurried high ending.
    let at = 0.02;
    const notes = random.int(4, 6);
    let f = random.range(1900, 2400);
    for (let i = 0; i < notes; i++) {
      const length = random.range(0.12, 0.27);
      const next = Math.min(2900, Math.max(1550, f * random.pick([0.78, 0.86, 1.12, 1.22, 1.3])));
      const level = random.range(0.7, 1);
      const line: Point[] = [
        [0, f * 0.96, 0],
        [0.02, f, level],
        [length * 0.55, f * random.range(0.98, 1.03), level * 0.9],
        [length * 0.85, next, level * 0.7],
        [length, next, 0],
      ];
      whistle(out, rate, at, line, 0.06, 0.6);
      at += length + random.range(0.02, 0.09);
      f = next;
    }
    for (let i = 0; i < random.int(4, 7); i++) {
      const high = random.range(4200, 6200);
      const twitter: Point[] = [
        [0, high, 0],
        [0.01, high * 1.1, 1],
        [0.035, high * 0.8, 0],
      ];
      whistle(out, rate, at, twitter, 0.1, 0.2);
      at += random.range(0.04, 0.06);
    }
  }),
);

add('gull', FULL, 4, (random, rate) =>
  tail(2.8, rate, (out) => {
    // One long call, then a laugh of short ones that sinks and gets faster.
    let at = 0.02;
    const voice = random.range(0.92, 1.1);
    const cry = (length: number, top: number, level: number): void => {
      for (const [k, share] of [
        [1, 0.62],
        [2, 0.5],
        [3, 0.26],
        [4, 0.1],
      ] as const) {
        const line: Point[] = [
          [0, top * 0.62 * k, 0],
          [length * 0.16, top * k, level * share],
          [length * 0.5, top * 0.93 * k, level * share * 0.9],
          [length, top * 0.66 * k, 0],
        ];
        whistle(out, rate, at, line, 0.02, 0.35);
      }
    };
    cry(random.range(0.42, 0.6), 1280 * voice, 1);
    at += random.range(0.55, 0.7);
    const laughs = random.int(3, 6);
    for (let i = 0; i < laughs; i++) {
      const t = i / laughs;
      cry(0.2 - t * 0.05, (1180 - t * 190) * voice, 0.85 - t * 0.4);
      at += 0.27 - t * 0.06;
    }
  }),
);

add('giggle', HALF, 3, (random, rate) =>
  tail(1.2, rate, (out) => {
    // A child that tries to be quiet: short breaths of "hi", which sink and get softer.
    const voice = random.range(0.92, 1.1);
    const count = random.int(4, 6);
    let at = 0.03;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const base = (560 - t * 120 + random.range(-25, 25)) * voice;
      const length = 0.085 + random.range(0, 0.02);
      const loud = 0.95 - t * 0.55;
      for (let k = 1; k <= 7; k++) {
        const f = base * k;
        // The two resonances of an "i"
        const near = (centre: number, width: number): number =>
          Math.exp(-(((f - centre * voice) / width) ** 2));
        const level = loud * (near(520, 300) * 0.8 + near(2750, 620) * 0.42 + 0.05 / k);
        const line: Point[] = [
          [0, f * 0.9, 0],
          [0.014, f * 1.05, level],
          [length * 0.6, f, level * 0.7],
          [length, f * 0.86, 0],
        ];
        whistle(out, rate, at, line, 0.12, 0.3);
      }
      at += length + 0.05 + t * 0.03 + random.range(0, 0.015);
    }
  }),
);

add('bird-tit', FULL, 3, (random, rate) =>
  tail(1.5, rate, (out) => {
    // Great tit: tea-cher, tea-cher, tea-cher.
    const high = random.range(4500, 5100);
    const low = high * random.range(0.7, 0.78);
    for (let i = 0; i < random.int(3, 4); i++) {
      const at = 0.02 + i * 0.33;
      const first: Point[] = [
        [0, high, 0],
        [0.012, high, 1],
        [0.08, high * 1.01, 0.9],
        [0.1, high, 0],
      ];
      const second: Point[] = [
        [0, low, 0],
        [0.015, low, 0.8],
        [0.12, low * 0.99, 0.7],
        [0.15, low, 0],
      ];
      whistle(out, rate, at, first, 0.05, 0.6);
      whistle(out, rate, at + 0.12, second, 0.05, 0.6);
    }
  }),
);

add('bird-robin', FULL, 4, (random, rate) =>
  tail(2.2, rate, (out) => {
    // Thin, sparkling and falling, with sudden changes of speed.
    let at = 0.02;
    while (at < 1.9) {
      const fast = random.chance(0.45);
      const f = random.range(2700, 6200);
      const count = fast ? random.int(4, 8) : 1;
      const length = fast ? 0.032 : random.range(0.1, 0.24);
      for (let i = 0; i < count && at < 2; i++) {
        const g = f * (1 - i * 0.025);
        const line: Point[] = [
          [0, g * 1.12, 0],
          [length * 0.2, g * 1.05, 1],
          [length * 0.7, g * (fast ? 0.86 : random.range(0.85, 1.1)), 0.7],
          [length, g * 0.84, 0],
        ];
        whistle(out, rate, at, line, 0.07, random.range(0.3, 0.6));
        at += length * 1.2;
      }
      at += random.range(0.02, 0.08);
    }
  }),
);

add('bird-sparrow', FULL, 5, (random, rate) =>
  tail(0.75, rate, (out) => {
    for (let i = 0, at = 0.01; i < random.int(1, 3); i++) {
      const f = random.range(3000, 3900);
      const line: Point[] = [
        [0, f * 0.8, 0],
        [0.014, f * 1.25, 1],
        [0.04, f, 0.8],
        [0.075, f * 0.72, 0.5],
        [0.1, f * 0.62, 0],
      ];
      whistle(out, rate, at, line, 0.35, random.range(0.4, 0.6));
      at += random.range(0.16, 0.25);
    }
  }),
);

add('bird-chaffinch', FULL, 3, (random, rate) =>
  tail(2.1, rate, (out) => {
    // A trill that falls in steps, runs faster and ends with a flourish.
    let at = 0.02;
    let f = random.range(4900, 5500);
    for (let i = 0; i < 13; i++) {
      const length = 0.12 - i * 0.0045;
      const line: Point[] = [
        [0, f * 1.12, 0],
        [length * 0.2, f, 0.5 + i * 0.03],
        [length * 0.75, f * 0.76, 0.5],
        [length * 0.9, f * 0.72, 0],
      ];
      whistle(out, rate, at, line, 0.08, 0.6);
      at += length;
      if (i % 4 === 3) f *= 0.87;
    }
    const flourish: Point[] = [
      [0, 2600, 0],
      [0.03, 3300, 0.9],
      [0.11, 2500, 0.9],
      [0.17, 4600, 0.8],
      [0.25, 3000, 0.7],
      [0.31, 2700, 0],
    ];
    whistle(out, rate, at + 0.02, flourish, 0.08, 0.6);
  }),
);

add('bird-pigeon', HALF, 2, (random, rate) => {
  // Wood pigeon: coo COO coo, coo-coo. Hollow, with breath in it.
  const out = silence(2.7, rate);
  const f = random.range(440, 480);
  const phrase = [
    [0.02, 0.24, 0.6, 1],
    [0.38, 0.52, 1, 1.09],
    [1.02, 0.42, 0.8, 1.03],
    [1.62, 0.24, 0.65, 1.04],
    [1.96, 0.42, 0.7, 0.98],
  ] as const;
  for (const [at, length, level, pitch] of phrase) {
    const g = f * pitch;
    const line: Point[] = [
      [0, g * 0.93, 0],
      [length * 0.25, g, level],
      [length * 0.7, g * 0.99, level * 0.85],
      [length, g * 0.92, 0],
    ];
    whistle(out, rate, at, line, 0.16, 0.6);
    burst(out, rate, random, {
      at,
      frequency: g * 1.1,
      q: 4,
      attack: length * 0.4,
      decay: length * 0.9,
      gain: level * 0.3,
    });
  }
  return finish([out], rate, 0.8, 0.05);
});

add('frog', HALF, 5, (random, rate, variant) => {
  // Pulses of the vocal cords through an inflated throat.
  const out = silence(0.85, rate);
  const deep = variant < 2;
  const throat = new Filter(
    'bandpass',
    rate,
    deep ? random.range(330, 420) : random.range(950, 1250),
    5,
  );
  const upper = new Filter('bandpass', rate, deep ? 920 : 2350, 6);
  const pulses = deep ? 44 : random.range(34, 62);
  const croaks = deep ? 1 : random.int(1, 3);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    let level = 0;
    for (let c = 0; c < croaks; c++) {
      const local = (t - 0.01 - c * 0.26) / (deep ? 0.6 : 0.2);
      if (local > 0 && local < 1) level = Math.sin(local ** 0.6 * Math.PI) ** 0.7;
    }
    phase += (pulses * (1 + random.range(-0.2, 0.2))) / rate;
    let pulse = 0;
    if (phase >= 1) {
      phase -= 1;
      pulse = random.range(0.8, 1) * level;
    }
    out[i] = throat.next(pulse) + upper.next(pulse) * 0.5;
  }
  return finish([out], rate, 0.8, 0.05);
});

/** Crickets that sit at different places and are almost in time with each other. */
add('insects', 32000, 1, (random, rate) => {
  const seconds = 7;
  const left = silence(seconds, rate);
  const right = silence(seconds, rate);
  for (let c = 0; c < 7; c++) {
    const f = random.range(3900, 5000);
    const pan = (c + 0.5) / 7;
    const level = random.range(0.15, 0.7) ** 1.3;
    const chirps = random.int(12, 17);
    const one = silence(0.09, rate);
    for (let p = 0; p < 3; p++) {
      const line: Point[] = [
        [0, f * 0.985, 0],
        [0.006, f, 0.6 + p * 0.2],
        [0.011, f, 0.6 + p * 0.2],
        [0.018, f * 0.98, 0],
      ];
      whistle(one, rate, 0.001 + p * 0.027, line, 0.04);
    }
    for (let i = 0; i < chirps; i++) {
      const at = ((i + 0.1 + random.range(0, 0.13)) / chirps) * (seconds - 0.15) * rate;
      const strength = level * random.range(0.75, 1);
      mix(left, one, at, strength * Math.cos((pan * Math.PI) / 2));
      mix(right, one, at + 9, strength * Math.sin((pan * Math.PI) / 2));
    }
  }
  return finish([left, right], rate, 0.7, 0.002);
});

/** People who talk far away. The melody of speech is there, but never a word. */
add('voices', HALF, 1, (random, rate) => {
  const seconds = 11.5;
  const channels = [silence(seconds, rate), silence(seconds, rate)];
  const vowels = [
    [700, 1150],
    [520, 1750],
    [310, 2100],
    [480, 900],
    [350, 760],
    [580, 1350],
  ] as const;
  for (let person = 0; person < 8; person++) {
    const base = person % 2 === 0 ? random.range(105, 140) : random.range(180, 235);
    const size = person % 2 === 0 ? 1 : 1.15;
    const pan = 0.12 + (person / 7) * 0.76;
    const level = random.range(0.4, 1);
    let at = random.range(0, 1.6);
    while (at < seconds - 0.6) {
      const syllables = random.int(3, 10);
      for (let s = 0; s < syllables && at < seconds - 0.3; s++) {
        const length = random.range(0.11, 0.24) * (s === syllables - 1 ? 1.5 : 1);
        const stress = random.chance(0.35) ? 1 : 0.6;
        const [f1, f2] = random.pick(vowels);
        const start = Math.round(at * rate);
        const count = Math.round(length * rate);
        const low = new Filter('bandpass', rate, f1 * size, 4.5);
        const high = new Filter('bandpass', rate, f2 * size, 6);
        const pitch = base * (1.14 - (s / syllables) * 0.26) * (stress === 1 ? 1.1 : 1);
        let phase = random.next();
        for (let i = 0; i < count && start + i < channels[0]!.length; i++) {
          const t = i / count;
          phase += (pitch * (1 + 0.05 * Math.sin(t * 3))) / rate;
          phase -= Math.floor(phase);
          const voice = (phase < 0.6 ? phase / 0.6 : (1 - phase) / 0.4) * 2 - 1;
          const envelope = Math.min(1, t * 6) * Math.min(1, (1 - t) * 3) * stress * level;
          const x = voice + random.range(-0.12, 0.12);
          const y = (low.next(x) + high.next(x) * 0.6) * envelope;
          channels[0]![start + i]! += y * Math.cos((pan * Math.PI) / 2);
          channels[1]![start + i]! += y * Math.sin((pan * Math.PI) / 2);
        }
        at += length * random.range(0.85, 1.1);
      }
      at += random.range(0.5, 2.4);
    }
  }
  // Walls and distance take the treble and blur what is left.
  const blurred = channels.map((data) => {
    new Filter('lowpass', rate, 1300, 0.6).run(data);
    const out = data.slice();
    for (const [delay, gain] of [
      [0.031, 0.5],
      [0.057, 0.42],
      [0.089, 0.34],
      [0.131, 0.26],
    ] as const) {
      mix(out, data, delay * rate, gain);
    }
    return out;
  });
  return loop(blurred, rate, 1.2, 0.8);
});

add('hammer', FULL, 3, (random, rate) => {
  const out = silence(0.9, rate);
  const anvil: Mode[] = [
    [612, 0.3, 0.3],
    [1385, 0.6, 0.5],
    [2240, 0.45, 0.45],
    [3510, 0.25, 0.3],
    [5120, 0.1, 0.2],
  ];
  strike(out, rate, detune(anvil, random, 0.02), 0.001, 0.4, 0.0012);
  strike(out, rate, [[170, 1, 0.08]], 0.001, 0.4, 0.002);
  burst(out, rate, random, { frequency: 1800, decay: 0.02, gain: 0.35 });
  return finish([out], rate, 0.85, 0.15);
});

add('knock', FULL, 3, (random, rate) => {
  const out = silence(0.35, rate);
  strike(out, rate, detune(ratios(2.1, WOOD), random, 0.06), 0.001, 0.5, 0.0015);
  burst(out, rate, random, { frequency: 1500, decay: 0.02, gain: 0.3 });
  return finish([out], rate);
});

add('plane', FULL, 2, (random, rate) => {
  // One stroke of a hand plane over a board.
  const out = silence(0.6, rate);
  sweep(out, rate, random, 1500, 2700, hump(0.45, 0.3), 0.9, 0.4);
  const wood = new Filter('bandpass', rate, 520, 2);
  const soft = new Filter('lowpass', rate, 4200, 0.6);
  for (let i = 0; i < out.length; i++) out[i] = soft.next(out[i]! + wood.next(out[i]!) * 1.2);
  return finish([out], rate, 0.8, 0.1);
});

add('clink', FULL, 3, (random, rate) => {
  // Cups and plates on a table.
  const out = silence(0.45, rate);
  const cup: Mode[] = [
    [2150, 0.6, 0.16],
    [3480, 0.5, 0.2],
    [5230, 0.25, 0.12],
    [7400, 0.1, 0.08],
  ];
  strike(out, rate, detune(cup, random, 0.08), 0.001, 0.4, 0.0008);
  if (random.chance(0.6)) {
    strike(out, rate, detune(cup, random, 0.08), random.range(0.06, 0.14), 0.22, 0.0008);
  }
  return finish([out], rate, 0.85, 0.08);
});

// Water

const water = (
  seconds: number,
  count: number,
  range: readonly [number, number],
  bed: number,
  bedFrequency: number,
  pulse: number,
) =>
  function render(random: Random, rate: number): Samples[] {
    const total = seconds + 1;
    const out = silence(total, rate);
    const swell = wander(1000, Math.round(total * pulse), random);
    const at = (t: number): number => swell[Math.min(999, Math.floor((t / total) * 1000))]!;
    const filter = new Filter('bandpass', rate, bedFrequency, 0.5);
    for (let i = 0; i < out.length; i++) {
      out[i] = filter.next(random.next() * 2 - 1) * bed * (0.45 + 0.55 * at(i / rate));
    }
    for (let i = 0; i < count; i++) {
      const t = random.next() * total;
      const f = range[0] * (range[1] / range[0]) ** random.next();
      bubble(out, rate, t, f, 0.35 * random.next() ** 3 * (0.25 + 0.75 * at(t)), 0.2);
    }
    return loop([out], rate, 1, 0.75);
  };

/** Slow water that laps against a quay. */
add('canal', 32000, 1, water(9, 420, [240, 1500], 0.1, 420, 1.1));
/** A lively jet that falls into a basin. */
add('fountain', 32000, 1, water(7, 2600, [480, 4200], 0.34, 2100, 2));

// Machines

add('turbine', HALF, 1, (random, rate) => {
  // Three blades pass in four seconds. Each presses the air down in a soft whoosh.
  const seconds = 4;
  const out = silence(seconds + 0.6, rate);
  const low = new Filter('bandpass', rate, 210, 0.7);
  const high = new Filter('bandpass', rate, 520, 1.1);
  const soft = new Filter('lowpass', rate, 1400, 0.6);
  for (let i = 0; i < out.length; i++) {
    const blade = ((i / rate) * 3) / seconds;
    const pass = Math.exp(-(((blade - Math.floor(blade) - 0.45) / 0.19) ** 2));
    const x = random.next() * 2 - 1;
    out[i] = soft.next(low.next(x) * (0.35 + pass) + high.next(x) * (0.08 + pass * 0.6));
  }
  const hum = ensemble(2 ** 16, rate, random, {
    frequency: 74,
    harmonics: [1, 0.5, 0.35, 0.1, 0.12],
    width: 5,
  });
  toPeak(hum, 0.09);
  for (let i = 0; i < out.length; i++) out[i]! += hum[i % hum.length]!;
  return loop([out], rate, 0.6, 0.75);
});

add('tram', HALF, 1, (random, rate) => {
  const seconds = 5;
  const out = silence(seconds + 0.6, rate);
  const rumble = new Filter('lowpass', rate, 170, 0.8);
  const roll = new Filter('bandpass', rate, 620, 0.7);
  const shake = wander(out.length, 40, random);
  for (let i = 0; i < out.length; i++) {
    const x = random.next() * 2 - 1;
    out[i] = rumble.next(x) * (0.7 + 0.5 * shake[i]!) + roll.next(x) * 0.16;
  }
  // Two axles cross each joint of the rails.
  const joint: Mode[] = [
    [74, 0.8, 0.16],
    [156, 0.7, 0.13],
    [438, 0.34, 0.09],
    [1180, 0.14, 0.07],
    [2350, 0.05, 0.05],
  ];
  for (let i = 0; i < 4; i++) {
    const at = 0.35 + i * 1.25;
    strike(out, rate, detune(joint, random, 0.03), at, 0.8, 0.004);
    strike(out, rate, detune(joint, random, 0.03), at + 0.17, 0.62, 0.004);
  }
  const motor = ensemble(2 ** 16, rate, random, {
    frequency: 146.8,
    harmonics: [0.8, 1, 0.3, 0.45, 0.12, 0.2, 0.05, 0.1],
    width: 3,
  });
  toPeak(motor, 0.16);
  for (let i = 0; i < out.length; i++) out[i]! += motor[i % motor.length]!;
  return loop([out], rate, 0.6, 0.75);
});

// Rooms

interface Space {
  seconds: number;
  /** First echoes from the walls. */
  echoes: readonly (readonly [delay: number, gain: number])[];
  tailLevel: number;
  build: number;
  bright: number;
  dark: number;
}

/**
 * Impulse response: first echoes from the walls, then a dense tail that loses its treble. It comes
 * in small pieces for those who can't use a worker.
 */
export function* renderSpace(
  { seconds, echoes, tailLevel, build, bright, dark }: Space,
  random: Random,
  rate: number,
): Generator<undefined, Samples[]> {
  const channels: Samples[] = [];
  for (const side of [0, 1]) {
    const out = silence(seconds, rate);
    const fall = decayFactor(seconds * 0.92, rate);
    let level = tailLevel;
    let low = 0;
    let lower = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / out.length;
      const cutoff = bright * (dark / bright) ** Math.min(1, t * 1.6);
      const k = 1 - Math.exp((-Math.PI * 2 * cutoff) / rate);
      low += k * (random.next() * 2 - 1 - low);
      lower += k * (low - lower);
      level *= fall;
      out[i] = lower * level * Math.min(1, i / (build * rate)) * Math.sqrt(8000 / cutoff);
      if (i % 12000 === 11999) yield undefined;
    }
    for (const [delay, gain] of echoes) {
      const at = delay * (1 + (side === 0 ? -0.04 : 0.05) * random.range(0.5, 1));
      const tap = silence(0.012, rate);
      burst(tap, rate, random, { kind: 'lowpass', frequency: bright, decay: 0.01, gain });
      mix(out, tap, at * rate, side === 0 ? 1 : 0.9);
    }
    channels.push(out);
  }
  let energy = 0;
  for (const data of channels) for (const value of data) energy += (value * value) / 2;
  return channels.map((data) => scale(data, 1 / Math.sqrt(energy)));
}

const room = (
  seconds: number,
  echoes: Space['echoes'],
  tailLevel: number,
  build: number,
  bright: number,
  dark: number,
) =>
  function render(random: Random, rate: number): Samples[] {
    const work = renderSpace({ seconds, echoes, tailLevel, build, bright, dark }, random, rate);
    let piece = work.next();
    while (!piece.done) piece = work.next();
    return piece.value;
  };

const LANE = [
  [0.011, 0.9],
  [0.019, 0.8],
  [0.027, 0.6],
  [0.041, 0.45],
  [0.058, 0.3],
] as const;
const SQUARE = [
  [0.052, 0.6],
  [0.081, 0.55],
  [0.117, 0.4],
  [0.163, 0.3],
  [0.24, 0.2],
] as const;
const FIELD = [
  [0.19, 0.3],
  [0.33, 0.25],
  [0.52, 0.16],
] as const;
add('room-lane', 0, 1, room(0.85, LANE, 0.24, 0.008, 5200, 1500));
add('room-square', 0, 1, room(1.7, SQUARE, 0.16, 0.05, 4200, 1100));
add('room-field', 0, 1, room(1.3, FIELD, 0.07, 0.2, 2400, 700));
add('room-hall', 0, 1, room(2.9, [], 0.2, 0.035, 5000, 1300));

/** Drops that fall into still water below a high vault. */
add('cave-drop', HALF, 5, (random, rate, variant) => {
  const out = silence(0.5, rate);
  const f = [620, 760, 930, 1120, 1380][variant]!;
  burst(out, rate, random, { frequency: 2600, attack: 0.001, decay: 0.012, gain: 0.12 });
  bubble(out, rate, 0.012, f, 0.8, 0.5);
  bubble(out, rate, 0.07 + random.range(0, 0.05), f * random.range(1.3, 1.7), 0.35, 0.6);
  return finish([out], rate, 0.8, 0.1);
});

export const RECIPES: readonly Recipe[] = recipes;

/** Calculates one variant. The same name and variant always give the same sound. */
export function renderRecipe(recipe: Recipe, variant: number, contextRate: number): Samples[] {
  let seed = variant * 7919 + 17;
  for (let i = 0; i < recipe.name.length; i++) seed = seed * 31 + recipe.name.charCodeAt(i);
  return recipe.render(new Random(seed | 0), recipe.rate || contextRate, variant);
}
