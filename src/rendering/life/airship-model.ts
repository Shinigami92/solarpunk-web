import { FLOOR, GATE } from '../../world/life/airline.ts';
import {
  BENCH_DEEP,
  EYE,
  GANGWAY,
  GONDOLA,
  halfAt,
  HELM,
  OPENING,
  SEATING,
  SIDE,
} from '../../world/life/gondola.ts';
import { lerp, Random } from '../../world/random.ts';
import { Kit, type Part } from './tram-kit.ts';
import { spline, type P3, type WeaveMesh } from './weave.ts';

export const AIRSHIP_LENGTH = 54;
const HALF = AIRSHIP_LENGTH / 2;
const TAU = Math.PI * 2;

/** What the material of an airship draws. The colour of a vertex tints it. */
export const SHIP = {
  /** Sewn cloth of the hull, with solar cells on its back. */
  skin: 0,
  fin: 1,
  /** White moulded shells. */
  shell: 2,
  brass: 3,
  wood: 4,
  floor: 5,
  cushion: 6,
  garden: 7,
  lamp: 8,
  rope: 9,
  /** Round wood, whose grain runs along the bar. */
  pole: 10,
  blade: 11,
} as const satisfies Record<string, Part>;

/**
 * How a part moves, in place of the way of a tram door. From 1 to 2 it swims with the tail of the
 * hull, and what is above 1 flaps like a fin.
 */
export const MOVE = {
  still: 0,
  swim: 1,
  plank: -1,
  /** Leaves of the gate, hinged at the front and at the back of the opening. */
  leafFront: -2,
  leafBack: -3,
  /** Of the right side. The one of the left side has 4. */
  propeller: -4,
} as const;

/** From nose to tail: place, half width, back, belly, height of the spine. */
const BODY = [
  [1, 0.001, 0.001, 0.001, -0.6],
  [0.975, 1.9, 1.4, 1.5, -0.5],
  [0.88, 4.6, 3.1, 3.6, -0.25],
  [0.68, 7.2, 4.6, 5.0, 0],
  [0.4, 8.2, 5.2, 5.3, 0.1],
  [0.08, 7.6, 5.0, 4.6, 0.2],
  [-0.28, 5.5, 3.8, 3.1, 0.6],
  [-0.6, 3.0, 2.2, 1.6, 1.3],
  [-0.84, 1.3, 1.0, 0.75, 2.0],
  [-0.97, 0.55, 0.5, 0.4, 2.5],
  [-1, 0.001, 0.001, 0.001, 2.6],
] as const;
/** Panels of cloth around the hull. A rib holds each seam. */
export const GORES = 16;

/** Point on the hull. `t` runs from nose to tail, `s` around it, 0.75 is the keel. */
function hullAt(t: number, s: number, lift = 0): P3 {
  const [z, rx, up, down, y] = spline(BODY, t) as [number, number, number, number, number];
  const a = s * TAU;
  const c = Math.cos(a);
  const n = Math.sin(a);
  // Between two ribs the cloth sinks in a little.
  const sag = Math.abs(Math.sin(s * GORES * Math.PI)) ** 1.3;
  const r = 1.012 - 0.022 * sag;
  return [c * (rx * r + lift), y + n * ((n > 0 ? up : down) * r + lift), z * HALF];
}

/** Height of the belly above a place on board. */
function bellyAt(x: number, z: number): number {
  let [from, to] = [0, 1];
  for (let i = 0; i < 24; i++) {
    const t = (from + to) / 2;
    if (spline(BODY, t)[0]! * HALF > z) from = t;
    else to = t;
  }
  const [, rx, , down, y] = spline(BODY, from) as [number, number, number, number, number];
  return y - down * Math.sqrt(Math.max(0, 1 - (x / rx) ** 2));
}

const TEAL = [0.05, 0.27, 0.27] as const;
const WHITE = [0.86, 0.84, 0.78] as const;
const OAK = [1, 0.92, 0.82] as const;

function hull(k: Kit, near: boolean): void {
  k.slide = MOVE.swim;
  k.use(SHIP.skin);
  const rows = near ? 72 : 26;
  const around = near ? GORES * 6 : GORES * 2;
  k.net(
    Array.from({ length: rows + 1 }, (_, i) =>
      Array.from({ length: around + 1 }, (__, j) => hullAt(i / rows, (j % around) / around)),
    ),
    ([x, y]) => [x, y, 0],
    // Which panel of cloth, and the way along the hull
    { closed: true, uv: (p, _, j) => [(j / around) * GORES, p[2]] },
  );
  if (!near) return;
  // Hoops of brass at the nose, and a cap from which the ropes start
  k.use(SHIP.brass, [1, 1, 1]);
  for (const t of [0.07, 0.115]) {
    k.tube(
      Array.from({ length: 49 }, (_, i) => hullAt(t, (i % 48) / 48, 0.03)),
      0.045,
      6,
    );
  }
  // Slim battens over every second seam of the lower half
  k.use(SHIP.pole, OAK);
  for (let g = 0; g < GORES; g += 2) {
    const s = g / GORES;
    if (s < 0.5 && s > 0) continue;
    k.tube(
      Array.from({ length: 41 }, (_, i) => hullAt(0.075 + (i / 40) * 0.88, s, 0.03)),
      (t) => 0.05 * (1 - t * 0.4),
      5,
    );
  }
}

/** Fin like a leaf, with a wooden spine and veins that stretch the cloth. */
function leaf(
  k: Kit,
  root: P3,
  tip: P3,
  chord: number,
  sweep: number,
  soft: number,
  near: boolean,
): void {
  const at = (t: number, across: number, lift: number): P3 => {
    const width = Math.sin(Math.PI * Math.min(0.999, t * 0.86 + 0.13)) ** 0.75 * chord;
    const thick = (0.1 * (1 - Math.abs(across) * 2) * (1 - t) + 0.012) * lift;
    return [
      lerp(root[0], tip[0], t),
      lerp(root[1], tip[1], t) + Math.sin(t * 2.2) * 0.5 + thick,
      lerp(root[2], tip[2], t) + across * width - sweep * t * t,
    ];
  };
  const rows = near ? 18 : 7;
  const wide = near ? 10 : 4;
  const upright = Math.abs(tip[1] - root[1]) > Math.abs(tip[0] - root[0]);
  for (const side of [1, -1]) {
    const grid = Array.from({ length: rows + 1 }, (_, i) =>
      Array.from({ length: wide + 1 }, (__, j) => {
        const p = at(i / rows, j / wide - 0.5, side);
        // An upright fin is thick to its sides.
        return upright ? ([p[0] + 0.05 * side, p[1], p[2]] as P3) : p;
      }),
    );
    k.use(SHIP.fin);
    k.slide = MOVE.swim + soft;
    k.net(grid, upright ? [side, 0, 0] : [0, side, 0], {
      uv: (_, i, j) => [i / rows, j / wide - 0.5],
    });
  }
  if (!near) return;
  k.use(SHIP.pole, OAK);
  k.tube(
    Array.from({ length: 19 }, (_, i) => at(i / 18, 0.5, 0)),
    (t) => 0.1 * (1 - t * 0.75),
    6,
  );
  k.tube(
    Array.from({ length: 19 }, (_, i) => at(i / 18, 0.06, 0)),
    (t) => 0.11 * (1 - t * 0.8),
    6,
  );
}

function fins(k: Kit, near: boolean): void {
  for (const side of [1, -1]) {
    leaf(k, [7 * side, -0.8, 9], [16.5 * side, -2.4, 4], 7, 5, 1, near);
    leaf(k, [0.4 * side, 2.2, -24], [8.5 * side, 3.1, -28], 5, 3.5, 1, near);
  }
  leaf(k, [0.01, 4.6, -4], [0.02, 9.2, -13], 8, 2, 0.2, near);
  k.slide = MOVE.swim;
}

/** Where the propellers turn: at both sides of the hull, behind the gondola. */
export const PROPELLER = { x: 7.3, y: -1.5, z: -11.2, r: 1.75 } as const;

function engines(k: Kit, near: boolean): void {
  const { x, y, z, r } = PROPELLER;
  for (const side of [1, -1]) {
    const c: P3 = [x * side, y, z];
    k.slide = MOVE.swim;
    k.use(SHIP.shell, WHITE);
    // Slim body with a ring around the blades
    k.turned(
      [c[0], c[1], c[2]],
      'z',
      near
        ? [
            [0.01, -0.62],
            [0.16, -0.5],
            [0.3, -0.12],
            [0.4, 0.5],
            [0.42, 1.1],
            [0.34, 1.8],
            [0.18, 2.3],
            [0.01, 2.5],
          ]
        : [
            [0.01, -0.6],
            [0.4, 0.6],
            [0.34, 1.8],
            [0.01, 2.5],
          ],
      near ? 20 : 6,
    );
    const ring = near ? 48 : 14;
    k.net(
      Array.from({ length: 9 }, (_, i) => {
        const a = (i / 8) * TAU;
        return Array.from({ length: ring + 1 }, (__, j): P3 => {
          const b = ((j % ring) / ring) * TAU;
          const wide = r + 0.12 + Math.cos(a) * 0.075;
          return [c[0] + Math.cos(b) * wide, c[1] + Math.sin(b) * wide, c[2] + Math.sin(a) * 0.34];
        });
      }),
      ([px, py, pz]) => {
        const l = Math.hypot(px - c[0], py - c[1]) || 1;
        const out = l - r - 0.12;
        return [((px - c[0]) / l) * out, ((py - c[1]) / l) * out, pz - c[2]];
      },
      { closed: true },
    );
    // Arms to the hull, and spokes that carry the ring
    k.use(SHIP.brass);
    const inner = x - 2.7;
    for (const [dy, dz] of [
      [1.3, 0.9],
      [-0.5, 0.9],
    ] as const) {
      k.tube(
        [
          [inner * side, y + dy, z + dz + 0.7],
          [(inner + 1.2) * side, y + dy * 0.55, z + dz + 0.3],
          [(x - 0.3) * side, y, z + dz],
        ],
        near ? 0.075 : 0.1,
        near ? 7 : 3,
      );
    }
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.5;
      const [p, q] = [Math.cos(a), Math.sin(a)];
      k.tube(
        [
          [c[0] + p * 0.3, c[1] + q * 0.3, c[2] + 0.4],
          [c[0] + p * (r + 0.1), c[1] + q * (r + 0.1), c[2] + 0.14],
        ],
        0.035,
        near ? 6 : 3,
      );
    }
    // The blades are drawn at the origin and put in place by the shader.
    k.slide = MOVE.propeller * side;
    k.use(SHIP.blade);
    for (let b = 0; b < 4; b++) {
      const turn = (b / 4) * TAU;
      const blade = (u: number, v: number): P3 => {
        const reach = lerp(0.14, r - 0.06, u);
        const wide = 0.34 * Math.sin(Math.PI * (0.16 + 0.78 * u)) ** 0.8;
        const twist = lerp(1.05, 0.3, u) * -side;
        const q = (v - 0.5) * wide;
        const [px, pz] = [q * Math.cos(twist), q * Math.sin(twist)];
        const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
        return [reach * cos - px * sin, reach * sin + px * cos, pz - 0.08];
      };
      const us = near ? [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1] : [0, 0.5, 1];
      const vs = near ? [0, 0.35, 0.7, 1] : [0, 1];
      k.patch(blade, us, vs, { uv: (_, u, v) => [v * 0.3, u * 1.6] });
      k.patch(blade, us, vs, { flip: true, uv: (_, u, v) => [v * 0.3, u * 1.6] });
    }
  }
  k.slide = MOVE.still;
}

/** The boat: planks below the floor, a band of enamel and a line of light. */
function boat(k: Kit, near: boolean): void {
  const { front, length } = GONDOLA;
  const steps = near ? 60 : 16;
  const place = (i: number): number => front - 0.05 - (i / steps) * (length - 0.1);
  /** Outline below the floor: how wide and how deep. */
  const CUT: readonly (readonly [wide: number, down: number])[] = near
    ? [
        [1, 0.02],
        [1.028, -0.03],
        [1.028, -0.16],
        [1.0, -0.2],
        [0.975, -0.34],
        [0.9, -0.62],
        [0.72, -0.9],
        [0.42, -1.1],
        [0, -1.18],
      ]
    : [
        [1, 0.02],
        [1.02, -0.2],
        [0.85, -0.7],
        [0, -1.18],
      ];
  const at = (i: number, j: number, side: number): P3 => {
    const z = place(i);
    const [wide, down] = CUT[j]!;
    const half = halfAt(z);
    const deep = 0.25 + 0.75 * Math.min(1, half / 2.1);
    return [side * half * wide, FLOOR + (down > -0.21 ? down : -0.2 + (down + 0.2) * deep), z];
  };
  const inEye = (z: number, x: number): boolean =>
    near && Math.hypot(z - EYE.z, x) < EYE.r + 0.1 && Math.abs(x) < EYE.r;
  for (const side of [1, -1]) {
    const part = (from: number, to: number): void =>
      k.net(
        Array.from({ length: steps + 1 }, (_, i) =>
          Array.from({ length: to - from + 1 }, (__, j) => at(i, from + j, side)),
        ),
        ([x, y, z]) => [side * 0.4 + x * 0.1, y - FLOOR > -0.25 ? 0 : -1, z * 0.01],
        {
          uv: (p, _, j) => [(from + j) * 0.21, p[2]],
          skip: (i, j) => {
            if (from + j < CUT.length - 3) return false;
            const p = at(i, from + j, side);
            const q = at(i + 1, from + j + 1, side);
            return inEye((p[2] + q[2]) / 2, (p[0] + q[0]) / 2);
          },
        },
      );
    k.use(SHIP.shell, near ? TEAL : [0.5, 0.52, 0.48]);
    if (near) {
      part(0, 3);
      k.use(SHIP.wood, [0.92, 0.72, 0.52]);
      part(3, CUT.length - 1);
      // Brass on the edge, and a line of light below it
      const edge = (wide: number, y: number): P3[] =>
        Array.from({ length: steps + 1 }, (_, i) => [
          side * halfAt(place(i)) * wide,
          FLOOR + y,
          place(i),
        ]);
      k.use(SHIP.brass);
      k.tube(edge(1.03, -0.02), 0.022, 5);
      k.use(SHIP.lamp, [1, 0.8, 0.52]);
      k.tube(edge(1.012, -0.19), 0.02, 4);
    } else {
      part(0, 1);
      k.use(SHIP.wood, [0.92, 0.72, 0.52]);
      part(1, CUT.length - 1);
    }
  }
}

function floor(k: Kit, near: boolean): void {
  const { front, length } = GONDOLA;
  k.use(SHIP.floor, OAK, 0.72);
  if (!near) {
    const zs = Array.from({ length: 13 }, (_, i) => front - 0.05 - (i / 12) * (length - 0.1));
    k.patch((z, x) => [x * halfAt(z), FLOOR, z], zs.toReversed(), [-1, 1], {
      uv: (p) => [p[0], p[2]],
    });
    return;
  }
  const zs: number[] = [];
  for (let z = front - 0.05; z > front - length + 0.05;) {
    zs.push(z);
    z -= Math.abs(z - EYE.z) < EYE.r + 0.3 ? 0.1 : 0.5;
  }
  zs.push(front - length + 0.05);
  const xs = Array.from({ length: 53 }, (_, i) => i / 26 - 1);
  const flat = (z: number, x: number): P3 => [x * halfAt(z), FLOOR, z];
  const open = (z: number, x: number): boolean =>
    Math.hypot(z - EYE.z, x * halfAt(z)) < EYE.r + 0.03;
  k.patch(flat, zs.toReversed(), xs, { uv: (p) => [p[0], p[2]], skip: open });
  // Down through the hull, so that nobody sees between the planks
  k.use(SHIP.wood, [0.8, 0.62, 0.46], 0.75);
  k.net(
    [0.004, -1.14].map((y) =>
      Array.from({ length: 41 }, (_, i): P3 => {
        const a = ((i % 40) / 40) * TAU;
        return [Math.cos(a) * (EYE.r + 0.02), FLOOR + y, EYE.z + Math.sin(a) * (EYE.r + 0.02)];
      }),
    ),
    ([x, , z]) => [-x, 0, EYE.z - z],
    { closed: true, uv: (p, _, j) => [p[1], j * 0.16] },
  );
  k.use(SHIP.brass);
  const hoop = (r: number, y: number): P3[] =>
    Array.from({ length: 49 }, (_, i) => {
      const a = ((i % 48) / 48) * TAU;
      return [Math.cos(a) * r, FLOOR + y, EYE.z + Math.sin(a) * r];
    });
  // Frame of the eye, flat enough to walk over
  k.net(
    [EYE.r - 0.06, EYE.r + 0.16].map((r) => hoop(r, 0.012)),
    [0, 1, 0],
    { closed: true },
  );
  k.net(
    [EYE.r - 0.06, EYE.r + 0.2].map((r) => hoop(r, -1.13)),
    [0, -1, 0],
    { closed: true },
  );
  // Petals in brass, like a rose window
  for (const [r, w] of [
    [0.24, 0.016],
    [0.62, 0.012],
  ] as const)
    k.tube(hoop(r, -0.006), w, 6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    const p = (r: number, turn: number): P3 => [
      Math.cos(a + turn) * r,
      FLOOR - 0.006,
      EYE.z + Math.sin(a + turn) * r,
    ];
    k.tube([p(0.24, 0), p(EYE.r - 0.05, 0)], 0.013, 5);
    const arch: P3[] = [];
    for (let s = 0; s <= 10; s++) {
      const t = s / 10;
      const r = 0.62 + (EYE.r - 0.1 - 0.62) * Math.sin(t * Math.PI);
      arch.push(p(r, (t * TAU) / 12));
    }
    k.tube(arch, 0.01, 5);
    const inner: P3[] = [];
    for (let s = 0; s <= 8; s++) {
      const t = s / 8;
      inner.push(p(0.24 + 0.34 * Math.sin(t * Math.PI), (t * TAU) / 12));
    }
    k.tube(inner, 0.008, 4);
  }
}

/** Places along the railing of one side, with the opening for the gangway left out. */
function railSpans(side: number): (readonly [from: number, to: number])[] {
  const front = GONDOLA.front - 0.12;
  const back = GONDOLA.front - GONDOLA.length + 0.12;
  if (side !== SIDE) return [[front, back]];
  return [
    [front, GATE + OPENING],
    [GATE - OPENING, back],
  ];
}

export const RAIL_IN = 0.1;
/** Arches that carry the gondola: places along the ship. */
export const ARCHES = [13.1, 9.3, 5.35, 1.35, -3.3, -7] as const;

function rails(k: Kit, near: boolean): void {
  const { rail } = GONDOLA;
  const at = (side: number, z: number, y: number, inset = RAIL_IN): P3 => [
    side * (halfAt(z) - inset),
    FLOOR + y,
    z,
  ];
  for (const side of [1, -1]) {
    for (const [from, to] of railSpans(side)) {
      const run = (y: number, step: number, inset?: number): P3[] => {
        const n = Math.max(2, Math.ceil((from - to) / step));
        return Array.from({ length: n + 1 }, (_, i) => at(side, lerp(from, to, i / n), y, inset));
      };
      const step = near ? 0.35 : 2.6;
      k.use(SHIP.wood, [1.06, 0.88, 0.7]);
      // A flat, wide handrail for elbows
      const top = run(rail, step);
      if (near) {
        k.net(
          Array.from({ length: 9 }, (_, i) => {
            const a = (i / 8) * TAU;
            return top.map(([x, y, z]): P3 => [
              x + Math.cos(a) * 0.066,
              y - 0.02 + Math.sin(a) * 0.028,
              z,
            ]);
          }),
          (p) => [0, p[1] - (FLOOR + rail - 0.02), 0],
          { uv: (p, i) => [i * 0.03, p[2]] },
        );
      } else k.tube(top, 0.07, 3);
      k.use(SHIP.brass);
      if (!near) {
        k.tube(run(rail * 0.5, step), 0.03, 3);
        continue;
      }
      k.tube(run(0.13, step), 0.014, 5);
      k.tube(run(rail - 0.16, step), 0.012, 5);
      const posts = Math.max(1, Math.round((from - to) / 1.28));
      for (let i = 0; i <= posts; i++) {
        const z = lerp(from, to, i / posts);
        k.tube(
          [at(side, z, -0.02), at(side, z, 0.5, RAIL_IN - 0.02), at(side, z, rail - 0.03)],
          0.021,
          7,
        );
        if (i === posts) continue;
        // Between two posts, stems grow from the floor and part like reeds.
        const next = lerp(from, to, (i + 1) / posts);
        for (let b = 1; b < 6; b++) {
          const foot = lerp(z, next, b / 6);
          const lean = (b - 3) * 0.05;
          k.tube(
            [
              at(side, foot, 0.13),
              at(side, foot + lean * 0.35, 0.5),
              at(side, foot + lean, rail - 0.16),
            ],
            0.0085,
            4,
          );
        }
      }
    }
  }
}

/** Bent wood from the edge of the floor to the hull, with ropes that cross between them. */
function arches(k: Kit, near: boolean): void {
  const foot = (side: number, z: number): P3 => [side * (halfAt(z) + 0.02), FLOOR - 0.12, z];
  const head = (side: number, z: number): P3 => {
    const x = side * (halfAt(z) + 1.15);
    return [x, bellyAt(x, z) + 0.06, z];
  };
  for (const side of [1, -1]) {
    ARCHES.forEach((z, i) => {
      const a = foot(side, z);
      const c = head(side, z);
      const bend = (t: number): P3 => [
        lerp(a[0], c[0], t ** 2.2) + side * 0.12 * Math.sin(t * Math.PI),
        lerp(a[1], c[1], t),
        z,
      ];
      k.use(SHIP.pole, OAK, near ? 0.9 : 1);
      k.tube(
        Array.from({ length: near ? 15 : 4 }, (_, n) => bend(n / (near ? 14 : 3))),
        near ? (t) => 0.062 + 0.05 * Math.abs(t - 0.35) : 0.09,
        near ? 9 : 3,
      );
      if (!near) return;
      k.use(SHIP.brass);
      for (const t of [0.03, 0.97]) {
        const [x, y] = bend(t);
        k.turned(
          [x, y, z],
          'y',
          [
            [0.05, -0.07],
            [0.115, -0.05],
            [0.115, 0.05],
            [0.05, 0.07],
          ],
          12,
        );
      }
      // Lantern on a hook
      const [lx, ly] = bend(0.62);
      const hang = lx - side * 0.34;
      k.tube(
        [
          [lx, ly, z],
          [lx - side * 0.2, ly + 0.09, z],
          [hang, ly, z],
          [hang, ly - 0.1, z],
        ],
        0.013,
        5,
      );
      k.turned(
        [hang, ly - 0.22, z],
        'y',
        [
          [0.02, 0.13],
          [0.09, 0.1],
          [0.1, 0.085],
          [0.075, 0.07],
        ],
        12,
      );
      k.use(SHIP.lamp, [1, 0.78, 0.48]);
      k.blob([hang, ly - 0.25, z], [0.075, 0.105, 0.075], 4, 0.9);
      const next = ARCHES[i + 1];
      if (next === undefined) return;
      k.use(SHIP.rope, [1, 1, 1]);
      // The ropes start above the heads, so that the view stays free.
      const b = head(side, next);
      const mid = bend(0.72);
      const other: P3 = [mid[0], mid[1], next];
      k.tube([mid, [b[0], b[1], b[2]]], 0.014, 5);
      k.tube([[c[0], c[1], c[2]], other], 0.014, 5);
      // A string of small lamps swings from arch to arch.
      const string: P3[] = Array.from({ length: 13 }, (_, n) => {
        const t = n / 12;
        const p = bend(0.7);
        return [p[0], p[1] - 0.34 * Math.sin(t * Math.PI), lerp(z, next, t)];
      });
      k.tube(string, 0.006, 4);
      k.use(SHIP.lamp, [1, 0.74, 0.42]);
      for (let n = 1; n < 12; n += 1.25) {
        const s = Math.min(11, Math.round(n));
        const [px, py, pz] = string[s]!;
        k.blob([px, py - 0.035, pz], [0.022, 0.03, 0.022], 2, 1);
      }
    });
  }
}

type Dir = readonly [number, number, number];

/** One folded leaf. Its front looks to `out`, and its light depends on that direction. */
function leafAt(k: Kit, foot: P3, along: Dir, out: Dir, long: number, wide: number): void {
  const side: P3 = [
    along[1] * out[2] - along[2] * out[1],
    along[2] * out[0] - along[0] * out[2],
    along[0] * out[1] - along[1] * out[0],
  ];
  const l = Math.hypot(...side) || 1;
  const p = (a: number, w: number, up: number): P3 => [
    foot[0] + along[0] * long * a + (side[0] / l) * wide * w + out[0] * up,
    foot[1] + along[1] * long * a + (side[1] / l) * wide * w + out[1] * up,
    foot[2] + along[2] * long * a + (side[2] / l) * wide * w + out[2] * up,
  ];
  const n: P3 = [out[0], out[1] * 0.8 + 0.25, out[2]];
  const first = k.vertex(p(0, 0, 0), n, 0, 0);
  k.vertex(p(0.45, 0.5, long * 0.14), n, 0.45, 1);
  k.vertex(p(1, 0, -long * 0.1), n, 1, 0);
  k.vertex(p(0.45, -0.5, long * 0.14), n, 0.45, 1);
  k.triangle(first, first + 2, first + 1);
  k.triangle(first, first + 3, first + 2);
}

/** Leaves and a few blossoms around a dark middle. */
function bush(k: Kit, rng: Random, c: P3, r: P3, leaves: number, kind: number): void {
  k.use(SHIP.garden, [0.1, kind, 0]);
  k.blob(c, [r[0] * 0.55, r[1] * 0.5, r[2] * 0.6], 1, 1);
  for (let i = 0; i < leaves; i++) {
    const a = rng.range(0, TAU);
    const up = rng.range(-0.35, 1);
    const flat = Math.sqrt(1 - up * up);
    const out: P3 = [Math.cos(a) * flat, up, Math.sin(a) * flat];
    const depth = rng.range(0.5, 0.86);
    const foot: P3 = [
      c[0] + out[0] * r[0] * depth,
      c[1] + out[1] * r[1] * depth,
      c[2] + out[2] * r[2] * depth,
    ];
    const blossom = rng.chance(0.13);
    const turn = rng.range(0, TAU);
    // Leaves grow outwards and a little to one side.
    const along: P3 = [
      out[0] * 0.6 + Math.cos(turn) * 0.7,
      out[1] * 0.6 + rng.range(-0.3, 0.6),
      out[2] * 0.6 + Math.sin(turn) * 0.7,
    ];
    const l = Math.hypot(...along) || 1;
    const long = blossom ? rng.range(0.03, 0.042) : rng.range(0.05, 0.085);
    k.use(SHIP.garden, [rng.range(0.25, 1), kind, blossom ? 1 : 0]);
    const way: P3 = [along[0] / l, along[1] / l, along[2] / l];
    leafAt(k, foot, way, out, long, blossom ? long : long * 0.62);
    if (blossom) leafAt(k, foot, [-way[0], way[1], -way[2]], out, long, long);
  }
}

/** A twig with leaves on both sides that hangs down in front of the hull. */
function veil(k: Kit, rng: Random, from: P3, side: number, drop: number, kind: number): void {
  const sway = rng.range(-0.12, 0.12);
  const at = (t: number): P3 => [
    from[0] + side * 0.07 * Math.sin(t * 2.4) - side * 0.12 * t * t,
    from[1] - drop * t,
    from[2] + sway * t + 0.03 * Math.sin(t * 9 + kind * 7),
  ];
  k.use(SHIP.garden, [0.12, kind, 0]);
  k.tube([at(0), at(0.33), at(0.66), at(1)], (t) => 0.007 - 0.004 * t, 3);
  const count = Math.round(drop * 17);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.6) / count;
    const turn = (i % 2 ? 1 : -1) * rng.range(0.5, 1);
    const fall = -rng.range(0.55, 0.9);
    const l = Math.hypot(0.35, fall, turn);
    k.use(SHIP.garden, [rng.range(0.3, 1), kind, rng.chance(0.06) ? 1 : 0]);
    leafAt(
      k,
      at(t),
      [(side * 0.35) / l, fall / l, turn / l],
      [side, 0.15, rng.range(-0.3, 0.3)],
      rng.range(0.055, 0.09) * (1.15 - t * 0.5),
      0.046 * (1.15 - t * 0.5),
    );
  }
}

/** Boxes with flowers outside of the railing, and what hangs down from them. */
function flowers(k: Kit, near: boolean): void {
  const rng = new Random(9);
  for (const side of [1, -1]) {
    for (const [from, to] of railSpans(side)) {
      const n = Math.max(1, Math.round((from - to) / 2.1));
      for (let i = 0; i < n; i++) {
        const a = lerp(from, to, (i + 0.06) / n);
        const b = lerp(from, to, (i + 0.94) / n);
        const middle = (a + b) / 2;
        if (middle > 13.2 || middle < -8.2) continue;
        const x = (z: number): number => side * (halfAt(z) + 0.2);
        const turn = Math.atan2(x(b) - x(a), b - a);
        const long = Math.abs(a - b) / 2;
        if (near) {
          k.use(SHIP.wood, [1.12, 0.98, 0.82]);
          const box = (y: number, half: number): P3[] => {
            const c: [number, number][] = [
              [1, 1],
              [1, -1],
              [-1, -1],
              [-1, 1],
              [1, 1],
            ];
            return c.map(([p, q]) => {
              const dx = p * half * Math.cos(turn) + q * long * Math.sin(turn);
              const dz = -p * half * Math.sin(turn) + q * long * Math.cos(turn);
              return [x(middle) + dx, FLOOR + y, middle + dz];
            });
          };
          const c = x(middle);
          k.net([box(0.12, 0.1), box(0.42, 0.155)], (p) => [p[0] - c, 0, (p[2] - middle) * 0.2], {
            uv: (p) => [p[1], p[2]],
          });
          // Hoops of brass hold the boards.
          k.use(SHIP.brass);
          k.tube(box(0.2, 0.121), 0.008, 4);
          k.tube(box(0.36, 0.15), 0.008, 4);
          // Arms from the edge of the floor carry it.
          for (const z of [lerp(a, b, 0.2), lerp(a, b, 0.8)])
            k.tube(
              [
                [x(z) - side * 0.24, FLOOR - 0.03, z],
                [x(z) - side * 0.04, FLOOR + 0.05, z],
                [x(z) + side * 0.08, FLOOR + 0.13, z],
              ],
              0.016,
              5,
            );
          k.use(SHIP.garden, [0.05, 0.5, 0]);
          k.net([box(0.415, 0.145), box(0.43, 0.001)], [0, 1, 0]);
        }
        const kind = rng.next();
        if (!near) {
          k.use(SHIP.garden, [0.45, kind, 0]);
          k.blob([x(middle), FLOOR + 0.4, middle], [0.26, 0.3, long * 0.95], 2, 1);
          k.net(
            [0, 1].map((t) =>
              [-1, 0, 1].map((q): P3 => [
                x(middle) + side * 0.12,
                FLOOR + 0.35 - t * 1.1,
                middle + q * long * (0.8 - 0.4 * t),
              ]),
            ),
            [side, 0, 0],
          );
          continue;
        }
        for (let m = 0; m < 9; m++) {
          const z = lerp(a, b, (m + 0.5) / 9);
          const r = rng.range(0.13, 0.21);
          bush(
            k,
            rng,
            [x(z) + rng.range(-0.04, 0.05), FLOOR + 0.45 + r * 0.35, z],
            [r, r * rng.range(0.85, 1.25), r * 1.1],
            46,
            kind,
          );
          for (let v = 0; v < 2; v++) {
            const drop = rng.range(0.4, 1.25) * rng.range(0.6, 1.3);
            veil(
              k,
              rng,
              [x(z) + side * 0.15, FLOOR + 0.43, z + rng.range(-0.1, 0.1)],
              side,
              drop,
              kind,
            );
          }
        }
      }
    }
  }
}

function benches(k: Kit, near: boolean): void {
  for (const { from, to } of SEATING) {
    const middle = (from + to) / 2;
    const long = (to - from) / 2;
    if (!near) {
      k.use(SHIP.wood, OAK, 0.85);
      k.box([0, FLOOR + 0.25, middle], [BENCH_DEEP, 0.22, long]);
      k.box([0, FLOOR + 0.7, middle], [0.05, 0.25, long]);
      continue;
    }
    for (const side of [1, -1]) {
      // Slats of the seat and of the back
      for (let i = 0; i < 5; i++) {
        k.use(SHIP.wood, i % 2 ? OAK : [1.08, 0.9, 0.72], 0.8);
        const x = side * (0.13 + i * 0.098);
        const dip = Math.sin(((i + 0.5) / 5) * Math.PI) * 0.018;
        k.box([x, FLOOR + 0.445 - dip, middle], [0.043, 0.014, long]);
      }
      for (let i = 0; i < 4; i++) {
        k.use(SHIP.wood, i % 2 ? [1.08, 0.9, 0.72] : OAK, 0.85);
        k.box([side * (0.085 - i * 0.012), FLOOR + 0.56 + i * 0.105, middle], [0.013, 0.042, long]);
      }
      k.use(SHIP.cushion, [1, 1, 1], 0.8);
      for (let i = 0; i < 3; i++) {
        const z = from + ((to - from) * (i + 0.5)) / 3;
        k.blob([side * 0.36, FLOOR + 0.475, z], [0.2, 0.035, 0.26], 5, 0.35);
        // The blob is open at its top.
        k.box([side * 0.36, FLOOR + 0.5075, z], [0.06, 0.002, 0.08]);
      }
      k.use(SHIP.brass, [1, 1, 1], 0.85);
      for (const z of [from + 0.12, middle, to - 0.12]) {
        k.tube(
          [
            [side * 0.52, FLOOR, z],
            [side * 0.5, FLOOR + 0.26, z],
            [side * 0.53, FLOOR + 0.42, z],
            [side * 0.3, FLOOR + 0.41, z],
            [side * 0.1, FLOOR + 0.42, z],
            [side * 0.05, FLOOR + 0.95, z],
          ],
          0.017,
          6,
        );
        if (z === middle) continue;
        // Arm rest
        k.tube(
          [
            [side * 0.53, FLOOR + 0.42, z],
            [side * 0.55, FLOOR + 0.62, z],
            [side * 0.42, FLOOR + 0.68, z],
            [side * 0.1, FLOOR + 0.67, z],
          ],
          0.019,
          6,
        );
      }
    }
    // Between both backs there is room for plants.
    const rng = new Random(Math.round(from * 10));
    for (let i = 0; i < 9; i++) {
      const r = rng.range(0.1, 0.14);
      const z = from + 0.2 + i * ((to - from - 0.4) / 8);
      bush(k, rng, [0, FLOOR + 0.9 + r * 0.4, z], [r * 0.7, r, r * 1.5], 36, from / 11);
    }
  }
}

function helm(k: Kit): void {
  const { z } = HELM;
  k.use(SHIP.shell, WHITE, 0.95);
  k.turned(
    [0, FLOOR, z + 0.1],
    'y',
    [
      [0.24, 0],
      [0.22, 0.05],
      [0.1, 0.18],
      [0.085, 0.62],
      [0.15, 0.86],
      [0.22, 0.95],
      [0.2, 1.0],
      [0.001, 1.02],
    ],
    20,
  );
  // Compass and two dials on the console
  k.use(SHIP.brass);
  k.turned(
    [0, FLOOR + 1.0, z + 0.1],
    'y',
    [
      [0.15, 0],
      [0.15, 0.05],
      [0.12, 0.06],
      [0.12, 0.03],
      [0.001, 0.03],
    ],
    24,
  );
  // The wheel stands upright in front of the pilot.
  const c: P3 = [0, FLOOR + 1.02, z - 0.24];
  const r = 0.34;
  const ring = (radius: number): P3[] =>
    Array.from({ length: 41 }, (_, i) => {
      const a = ((i % 40) / 40) * TAU;
      return [c[0] + Math.cos(a) * radius, c[1] + Math.sin(a) * radius, c[2]];
    });
  k.tube(
    [
      [0, FLOOR + 0.86, z + 0.08],
      [0, FLOOR + 1.0, z - 0.1],
      [c[0], c[1], c[2] - 0.05],
    ],
    0.035,
    8,
  );
  k.use(SHIP.pole, [0.86, 0.6, 0.4], 0.95);
  k.tube(ring(r), 0.021, 9);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const p = (q: number): P3 => [c[0] + Math.cos(a) * q, c[1] + Math.sin(a) * q, c[2]];
    k.tube([p(0.05), p(r)], 0.011, 6);
    k.tube([p(r), p(r + 0.05), p(r + 0.12)], (t) => 0.012 + 0.008 * Math.sin(t * Math.PI), 7);
  }
  k.use(SHIP.brass);
  k.turned(
    c,
    'z',
    [
      [0.001, -0.045],
      [0.055, -0.035],
      [0.07, 0.01],
      [0.05, 0.05],
      [0.001, 0.055],
    ],
    16,
  );
  k.tube(ring(r - 0.045), 0.006, 5);
  // A bell on the last arch, for the departure
  k.turned(
    [0.62, FLOOR + 1.62, z + 0.35],
    'y',
    [
      [0.001, 0.13],
      [0.05, 0.12],
      [0.065, 0.05],
      [0.085, -0.02],
      [0.11, -0.05],
      [0.1, -0.05],
      [0.05, 0.05],
    ],
    18,
  );
  k.tube(
    [
      [0.62, FLOOR, z + 0.35],
      [0.86, FLOOR + 0.9, z + 0.35],
      [0.8, FLOOR + 1.75, z + 0.35],
      [0.62, FLOOR + 1.86, z + 0.35],
      [0.62, FLOOR + 1.74, z + 0.35],
    ],
    0.014,
    6,
  );
}

/** The gangway, and the leaves of the gate that open to become its handrails. */
function gangway(k: Kit): void {
  const { rail } = GONDOLA;
  const inner = halfAt(GATE) - 0.06;
  k.slide = MOVE.plank;
  k.use(SHIP.floor, OAK, 0.9);
  const wide = OPENING - 0.05;
  k.box(
    [(SIDE * (inner + GANGWAY)) / 2, FLOOR - 0.022, GATE],
    [(GANGWAY - inner) / 2, 0.018, wide],
  );
  k.use(SHIP.brass);
  for (const q of [-1, 1]) {
    k.box(
      [(SIDE * (inner + GANGWAY)) / 2, FLOOR - 0.025, GATE + q * (wide + 0.012)],
      [(GANGWAY - inner) / 2, 0.028, 0.014],
    );
  }
  k.use(SHIP.lamp, [1, 0.8, 0.52]);
  k.box([SIDE * (GANGWAY - 0.03), FLOOR - 0.002, GATE], [0.02, 0.006, wide - 0.03]);
  const x = SIDE * (halfAt(GATE) - RAIL_IN);
  for (const q of [1, -1]) {
    k.slide = q > 0 ? MOVE.leafFront : MOVE.leafBack;
    const hinge = GATE + q * OPENING;
    const at = (t: number, y: number): P3 => [x, FLOOR + y, hinge - q * t * (OPENING - 0.02)];
    k.use(SHIP.pole, [1.06, 0.88, 0.7]);
    k.tube([at(0.02, rail - 0.02), at(0.5, rail - 0.02), at(1, rail - 0.02)], 0.03, 8);
    k.use(SHIP.brass);
    k.tube([at(0.02, 0.13), at(1, 0.13), at(1, rail - 0.04)], 0.014, 6);
    k.tube([at(0.03, 0.05), at(0.03, rail)], 0.024, 8);
    for (let i = 1; i < 6; i++) k.tube([at(i / 6, 0.13), at(i / 6, rail - 0.04)], 0.0085, 4);
  }
  k.slide = MOVE.still;
}

/** Lamps at the tips, for the view from the city. */
function beacons(k: Kit, near: boolean): void {
  k.slide = MOVE.swim;
  k.use(SHIP.lamp, [1, 0.7, 0.35]);
  const detail = near ? 3 : 2;
  for (const x of [1, -1]) k.blob([x * 7.9, -1.6, 9], [0.28, 0.28, 0.5], detail, 1);
  k.blob([0, -0.6, HALF - 0.35], [0.35, 0.35, 0.5], detail, 1);
  k.blob([0, 2.6, -HALF + 0.1], [0.22, 0.22, 0.4], detail, 1);
  k.slide = MOVE.still;
}

/** A flying whale with a garden boat below its belly. The far one is a sketch of the near one. */
export function buildAirship(near: boolean): WeaveMesh {
  const k = new Kit();
  hull(k, near);
  fins(k, near);
  engines(k, near);
  boat(k, near);
  floor(k, near);
  rails(k, near);
  arches(k, near);
  flowers(k, near);
  benches(k, near);
  if (near) {
    helm(k);
    gangway(k);
  }
  beacons(k, near);
  return k.build();
}
