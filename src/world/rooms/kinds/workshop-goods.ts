import type { Random } from '../../random.ts';
import { iron, leather, orb, slab, steel } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { hoop, lathe, pole } from '../../street/shapes.ts';
import { ACCENTS } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { CREAM, UP, chip, cut, onWall, posed, round, shift, strip } from './workshop-things.ts';

/** Things that people bring to be mended, and the box that goes with them. */

const [, CORAL, SUN, SKY] = ACCENTS as [Vec3, Vec3, Vec3, Vec3];

/** Toolbox of wood with a bar to carry it. */
export function toolbox(d: Draft, rng: Random, x: number, y: number, z: number, turn = 0): void {
  const own = d.at(x, y, z, turn);
  const tint = rng.pick(ACCENTS);
  const flat = { bevel: 0 };
  own.use('plaster', tint, 0.15, 0.4);
  for (const s of [-1, 1]) {
    slab(own, s * 0.1, 0, 0, 0.007, 0.12, 0.22, 0, flat);
    const end: Vec2[] = [
      [-0.107, 0],
      [0.107, 0],
      [0.107, 0.12],
      [0.03, 0.24],
      [-0.03, 0.24],
      [-0.107, 0.12],
    ];
    cut(own, { o: [0, 0, s * 0.22 - 0.007], right: [1, 0, 0], up: UP }, end, 0.014, { back: true });
  }
  own.use('beam', [0.4, 0.3, 0.2], 0.2, 0.3, 0.5);
  slab(own, 0, 0.02, 0, 0.095, 0.03, 0.21, 0, flat);
  wood(own, 0.2);
  own.tube(
    [
      [0, 0.21, -0.215],
      [0, 0.21, 0.215],
    ],
    0.012,
    6,
  );
  for (let k = 0; k < 5; k++) {
    if (k % 2) steel(own);
    else own.use('ceramic', ACCENTS[k]!, 0.1, 0.3);
    const b = -0.15 + k * 0.07;
    own.tube(
      [
        [rng.range(-0.06, 0.06), 0.03, b],
        [rng.range(-0.07, 0.07), rng.range(0.15, 0.2), b + rng.range(-0.05, 0.05)],
      ],
      0.009,
      5,
    );
  }
}

/** Radio with a round loudspeaker. The host waits for something worth playing. */
export function radio(d: Draft, x: number, y: number, z: number, turn: number, tint: Vec3): void {
  const own = d.at(x, y, z, turn);
  wood(own, 0.15);
  slab(own, 0, 0.012, 0, 0.075, 0.25, 0.19, 0, { bevel: 0.022 });
  own.use('fabric', tint, 0.1, 0.05);
  const front = onWall(0.074, 0, 0);
  cut(own, shift(front, -0.075, 0.13), round(0, 0, 0.085, 16), 0.003);
  brass(own);
  pole(own, hoop(0.078, 0.13, 0.075, 0.086, 16, [0, 0, -1], UP), 0.005, 4, [1, 0, 0]);
  own.use('emissive', [1, 0.8, 0.5], 0, 0.15);
  cut(own, shift(front, 0.095, 0.18), strip(0, -0.022, 0.022, 0.065), 0.003);
  own.use('ceramic', [0.8, 0.15, 0.1], 0, 0.3);
  cut(own, shift(front, 0.11, 0.18), strip(0, -0.022, 0.022, 0.0015), 0.005);
  brass(own);
  for (const b of [-0.06, -0.13])
    posed(own, [0.075, 0.085, b], [0, 1, 0], [1, 0, 0], (knob) =>
      lathe(
        knob,
        0,
        0,
        [
          [0.02, 0],
          [0.018, 0.018],
          [0, 0.02],
        ],
        9,
        { plain: true },
      ),
    );
  steel(own);
  own.tube(
    [
      [-0.05, 0.25, 0.15],
      [-0.09, 0.62, 0.02],
    ],
    0.0025,
    3,
  );
  leather(own);
  pole(
    own,
    [
      [0, 0.24, -0.1],
      [0, 0.285, -0.08],
      [0, 0.285, 0.08],
      [0, 0.24, 0.1],
    ],
    0.007,
    4,
  );
}

/** Sewing machine with a hand wheel and golden lines. It looks along x. */
export function sewingMachine(d: Draft, x: number, y: number, z: number, turn: number): void {
  const own = d.at(x, y, z, turn);
  wood(own, 0.3);
  slab(own, 0, 0, 0, 0.1, 0.045, 0.23, 0, { bevel: 0.008 });
  const body: Vec2[] = [
    [0.09, 0.045],
    [0.185, 0.045],
    [0.165, 0.12],
    [0.165, 0.25],
    [0.14, 0.29],
    [-0.12, 0.29],
    [-0.165, 0.27],
    [-0.165, 0.12],
    [-0.125, 0.12],
    [-0.12, 0.2],
    [-0.09, 0.215],
    [0.07, 0.215],
    [0.095, 0.19],
    [0.1, 0.12],
  ];
  own.use('ceramic', [0.05, 0.13, 0.14], 0.05, 0.3);
  cut(own, onWall(-0.04, 0, 0), body, 0.08, { bevel: 0.012, back: true });
  brass(own);
  const gold = onWall(0.0405, 0, 0);
  cut(own, gold, strip(-0.01, 0.235, 0.24, 0.1), 0.001);
  cut(own, gold, strip(-0.01, 0.265, 0.27, 0.12), 0.001);
  cut(own, gold, round(0.13, 0.17, 0.018, 8), 0.001);
  steel(own);
  slab(own, 0, 0.045, 0.1, 0.05, 0.048, 0.09, 0, { bevel: 0 });
  for (const [b, low, r] of [
    [0.145, 0.05, 0.003],
    [0.135, 0.09, 0.005],
  ] as const)
    own.tube(
      [
        [0.01, low, b],
        [0.01, 0.13, b],
      ],
      r,
      4,
    );
  const wheel = hoop(0, 0.235, -0.195, 0.058, 14, [1, 0, 0], UP);
  pole(own, wheel, 0.009, 5, [0, 0, 1]);
  own.tube(
    [
      [0, 0.235, -0.16],
      [0, 0.235, -0.2],
    ],
    0.02,
    7,
  );
  chip(own, [0, 0.235, -0.195], [1, 0, 0], UP, [0.055, 0.008, 0.004]);
  chip(own, [0, 0.235, -0.195], UP, [1, 0, 0], [0.055, 0.008, 0.004]);
  // Thread
  own.use('fabric', CORAL, 0.05, 0.05);
  lathe(
    own,
    0,
    -0.09,
    [
      [0.016, 0.29],
      [0.016, 0.335],
      [0, 0.336],
    ],
    8,
    { plain: true },
  );
}

/** Teddy bear with a patch, ready to go home. It looks along x. */
export function teddy(d: Draft, x: number, y: number, z: number, turn: number): void {
  const own = d.at(x, y, z, turn);
  const fur = (g = 1): void => void own.use('fabric', [0.55 * g, 0.34 * g, 0.16 * g], 0.2, 0.05);
  const soft = { sides: 8, rows: 6 };
  fur();
  orb(own, 0, 0.1, 0, 0.085, { ...soft, tall: 1.15 });
  orb(own, 0.01, 0.255, 0, 0.072, soft);
  for (const s of [-1, 1]) {
    orb(own, 0.075, 0.035, s * 0.062, 0.042, { sides: 7, rows: 4 });
    orb(own, 0.035, 0.135, s * 0.092, 0.036, { sides: 6, rows: 4, tall: 1.4 });
    orb(own, 0, 0.32, s * 0.055, 0.026, { sides: 6, rows: 4 });
  }
  fur(1.4);
  orb(own, 0.068, 0.24, 0, 0.032, { sides: 7, rows: 4, tall: 0.85 });
  own.use('ceramic', [0.02, 0.02, 0.02], 0, 0.3);
  orb(own, 0.099, 0.25, 0, 0.01, { sides: 5, rows: 3 });
  for (const s of [-1, 1]) orb(own, 0.071, 0.277, s * 0.027, 0.009, { sides: 5, rows: 3 });
  own.use('fabric', CORAL, 0.1, 0.05);
  chip(own, [0.082, 0.11, 0.02], UP, [0.95, 0.1, 0.29], [0.026, 0.003, 0.022]);
}

/** Paper tag on a string: this one is ready. */
export function tag(d: Draft, [x, y, z]: Vec3, turn: number, tint: Vec3 = CREAM): void {
  const own = d.at(x, y, z, turn);
  own.use('plaster', [0.6, 0.45, 0.3], 0.1, 0.4);
  own.tube(
    [
      [0, 0, 0],
      [0.004, -0.06, 0],
    ],
    0.0015,
    3,
  );
  own.use('plaster', tint, 0.05, 0.4);
  const line: Vec2[] = [
    [-0.025, -0.14],
    [0.025, -0.14],
    [0.025, -0.075],
    [0, -0.055],
    [-0.025, -0.075],
  ];
  cut(own, onWall(0.004, 0, 0), line, 0.001, { back: true });
}

/** The inside of a radio: a plate with valves, a coil and wires. It lies open on the table. */
export function chassis(d: Draft, x: number, y: number, z: number, turn: number): void {
  const own = d.at(x, y, z, turn);
  steel(own);
  slab(own, 0, 0.02, 0, 0.09, 0.05, 0.17, 0, { bevel: 0.004 });
  for (const [a, b, tall] of [
    [-0.03, -0.11, 0.09],
    [-0.03, -0.05, 0.075],
    [-0.035, 0.01, 0.1],
  ] as const) {
    iron(own);
    own.tube(
      [
        [a, 0.05, b],
        [a, 0.07, b],
      ],
      0.016,
      7,
    );
    own.use('emissive', [1, 0.7, 0.4], 0, 0.1);
    orb(own, a, 0.07 + tall / 2, b, 0.018, { sides: 7, rows: 5, tall: tall / 0.036 });
  }
  own.use('copper', [1.1, 0.9, 0.8], 0, 0.3);
  own.tube(
    [
      [0.03, 0.075, 0.04],
      [0.03, 0.075, 0.13],
    ],
    0.024,
    8,
  );
  iron(own);
  slab(own, -0.04, 0.05, 0.11, 0.032, 0.115, 0.036, 0, { bevel: 0.004 });
  for (const [k, tint] of [CORAL, SUN, SKY].entries()) {
    own.use('ceramic', tint, 0, 0.3);
    own.tube(
      [
        [0.04, 0.05, -0.1 + k * 0.04],
        [0.09, 0.075, -0.07 + k * 0.03],
        [0.13, 0.03, -0.09 + k * 0.05],
        [0.16, 0.004, -0.02 + k * 0.04],
      ],
      0.003,
      3,
    );
  }
}

/** Alarm clock with two bells. */
export function clock(d: Draft, x: number, y: number, z: number, turn: number, tint: Vec3): void {
  const own = d.at(x, y, z, turn);
  const c: Vec3 = [0, 0.085, 0];
  posed(own, c, [0, -1, 0], [1, 0, 0], (body) => {
    body.use('ceramic', tint, 0.1, 0.3);
    lathe(
      body,
      0,
      0,
      [
        [0, -0.034],
        [0.055, -0.03],
        [0.066, -0.02],
        [0.066, 0.024],
        [0.06, 0.03],
        [0.056, 0.024],
      ],
      16,
      { plain: true },
    );
  });
  const front = onWall(0.021, c[1], 0);
  own.use('ceramic', CREAM, 0, 0.3);
  cut(own, front, round(0, 0, 0.057, 16), 0.003);
  own.use('ceramic', [0.05, 0.05, 0.06], 0, 0.3);
  cut(own, front, strip(0, 0, 0.042, 0.002), 0.0045);
  cut(
    own,
    front,
    [
      [0, -0.003],
      [0.028, 0.014],
      [0.026, 0.018],
      [0, 0.003],
    ],
    0.0045,
  );
  for (const [a, b] of [
    [0, 0.05],
    [0, -0.05],
    [0.05, 0],
    [-0.05, 0],
  ] as const)
    cut(own, front, round(a, b, 0.004, 5), 0.0045);
  brass(own);
  for (const s of [-1, 1]) {
    orb(own, 0, 0.162, s * 0.034, 0.024, { sides: 8, rows: 4, tall: 0.7 });
    own.tube(
      [
        [0, 0.04, s * 0.04],
        [0.005, 0, s * 0.055],
      ],
      0.006,
      4,
    );
  }
}

/** Toaster with round shoulders. */
export function toaster(d: Draft, x: number, y: number, z: number, turn: number, tint: Vec3): void {
  const own = d.at(x, y, z, turn);
  own.use('ceramic', tint, 0.05, 0.3);
  slab(own, 0, 0.012, 0, 0.085, 0.18, 0.14, 0, { bevel: 0.03 });
  iron(own);
  slab(own, 0, 0, 0, 0.07, 0.014, 0.125, 0, { bevel: 0 });
  for (const a of [-0.03, 0.03]) slab(own, a, 0.18, 0, 0.012, 0.1815, 0.095, 0, { bevel: 0 });
  own.use('ceramic', [0.1, 0.1, 0.1], 0, 0.3);
  slab(own, 0, 0.12, 0.146, 0.016, 0.135, 0.012, 0, { bevel: 0.003 });
}

/** Table fan behind a cage of wire. */
export function fan(d: Draft, x: number, y: number, z: number, turn: number, tint: Vec3): void {
  const own = d.at(x, y, z, turn);
  own.use('ceramic', tint, 0.1, 0.3);
  lathe(
    own,
    0,
    0,
    [
      [0.1, 0],
      [0.098, 0.018],
      [0.03, 0.035],
      [0.018, 0.06],
      [0.016, 0.17],
    ],
    14,
    { plain: true },
  );
  const hub = 0.27;
  own.tube(
    [
      [-0.09, hub, 0],
      [-0.085, hub, 0],
      [-0.01, hub, 0],
      [0.0, hub, 0],
    ],
    (t) => (t === 0 ? 0.01 : t === 1 ? 0.02 : 0.05),
    9,
  );
  slab(own, -0.03, 0.16, 0, 0.012, 0.24, 0.012, 0, { bevel: 0 });
  own.use('ceramic', CREAM, 0.05, 0.3);
  for (let k = 0; k < 4; k++) {
    const a = 0.4 + (k / 4) * Math.PI * 2;
    const out: Vec3 = [0, Math.sin(a), Math.cos(a)];
    chip(
      own,
      [0.03, hub + out[1] * 0.085, out[2] * 0.085],
      out,
      [0.35, out[2] * 0.9367, -out[1] * 0.9367],
      [0.06, 0.034, 0.002],
    );
  }
  brass(own);
  for (const [a, r] of [
    [-0.015, 0.165],
    [0.03, 0.172],
    [0.07, 0.15],
    [0.085, 0.07],
  ] as const)
    pole(own, hoop(a, hub, 0, r, 18, [0, 0, -1], UP), 0.0035, 3, [1, 0, 0]);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const at = (px: number, r: number): Vec3 => [px, hub + Math.sin(a) * r, Math.cos(a) * r];
    own.tube([at(-0.015, 0.165), at(0.03, 0.172), at(0.07, 0.15), at(0.085, 0.07)], 0.0022, 3);
  }
}
