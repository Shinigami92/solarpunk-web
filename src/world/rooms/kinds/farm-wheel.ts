import type { Random } from '../../random.ts';
import { iron, orb, piece, plank, rod, slab } from '../../street/craft.ts';
import { disc, TAU } from '../../street/shapes.ts';
import type { Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece } from '../room.ts';
import { circle, foam, overflow, ripple, water } from './bath-pools.ts';
import { EVEN } from './bath-spring.ts';
import { GREENS } from './farm-marsh.ts';
import { carp, cress, crop, pad, sign } from './farm-things.ts';
import { CREAM, flat, glaze, matt, shade } from './home-things.ts';
import { shade as vary } from './seeds-plants.ts';
import { frog } from './study-animals.ts';
import { reedmace } from './study-marsh.ts';

/** The pond in the house, the wheel that lifts its water, and the long way that it takes down. */

const LEVEL = 0.4;
/** Wood that has stood in water for years. */
export const grey = (d: Draft, tone = 1, seed = 0.3): void =>
  void d.use('beam', [0.8 * tone, 0.76 * tone, 0.68 * tone], 0.2, seed);
const wet = (d: Draft, seed = 0.3): void => void d.use('beam', [0.5, 0.42, 0.34], 0.2, seed);

const shore = (a: number): number =>
  1 + 0.055 * Math.sin(a * 2 + 0.6) + 0.035 * Math.sin(a * 3 + 1);

/** Water that runs over boards. */
function stream(d: Draft, a: Vec3, b: Vec3, half: number): void {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
  const [sx, sz] = [(-(b[2] - a[2]) / l) * half, ((b[0] - a[0]) / l) * half];
  d.use('window', [0.55, 0.8, 0.62], 0, 38, 0.5);
  d.quad(
    [a[0] - sx, a[1], a[2] - sz],
    [a[0] + sx, a[1], a[2] + sz],
    [b[0] + sx, b[1], b[2] + sz],
    [b[0] - sx, b[1], b[2] - sz],
    11,
    1,
  );
}

/** Open channel of three boards. */
function chute(d: Draft, a: Vec3, b: Vec3, half: number, seed: number): void {
  const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
  const [nx, nz] = [-(b[2] - a[2]) / l, (b[0] - a[0]) / l];
  const move = (p: Vec3, s: number, y: number): Vec3 => [p[0] + nx * s, p[1] + y, p[2] + nz * s];
  grey(d, 0.95, seed);
  plank(d, move(a, 0, -0.07), move(b, 0, -0.07), half * 2, 0.022, UP, flat);
  for (const s of [-1, 1])
    plank(d, move(a, s * half, -0.015), move(b, s * half, -0.015), 0.022, 0.13, UP, flat);
  stream(d, move(a, 0, 0), move(b, 0, 0), half - 0.012);
}

const UP: Vec3 = [0, 1, 0];

/** Scoop wheel with its axle along x. It stands in the water, and so it is wet to the top. */
function scoopWheel(d: Draft, x: number, cy: number, r: number): void {
  const at = (a: number, q: number, o: number): Vec3 => [
    x + o,
    cy + Math.sin(a) * q,
    Math.cos(a) * q,
  ];
  const n = 32;
  for (const side of [-1, 1]) {
    const [o0, o1] = [side * 0.17 - 0.025, side * 0.17 + 0.025];
    const [r0, r1] = [r - 0.13, r - 0.02];
    for (let k = 0; k < n; k++) {
      if (k % 4 === 0) wet(d, (k / n + side * 0.2 + 1) % 1);
      const [a, b] = [(k / n) * TAU, ((k + 1) / n) * TAU];
      d.quad(at(a, r1, o0), at(a, r1, o1), at(b, r1, o1), at(b, r1, o0));
      d.quad(at(a, r0, o1), at(a, r0, o0), at(b, r0, o0), at(b, r0, o1));
      d.quad(at(a, r0, o1), at(b, r0, o1), at(b, r1, o1), at(a, r1, o1));
      d.quad(at(b, r0, o0), at(a, r0, o0), at(a, r1, o0), at(b, r1, o0));
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + 0.1;
      wet(d, k / 8);
      plank(
        d,
        at(a, 0.08, side * 0.17),
        at(a, r - 0.1, side * 0.17),
        0.075,
        0.035,
        [1, 0, 0],
        flat,
      );
      const b = a + TAU / 16;
      plank(
        d,
        at(b - TAU / 16, r * 0.52, side * 0.17),
        at(b + TAU / 16, r * 0.52, side * 0.17),
        0.05,
        0.028,
        [1, 0, 0],
        flat,
      );
    }
  }
  // Buckets that look where the wheel turns. After the highest point they pour to the side.
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * TAU + 0.12;
    const tangent: Vec3 = [0, Math.cos(a), -Math.sin(a)];
    const c = at(a, r - 0.03, 0);
    d.use('beam', [0.74, 0.62, 0.48], 0.2, (k * 0.37) % 1);
    piece(d, c, [1, 0, 0], tangent, [0.145, 0.085, 0.085], flat);
    const out: Vec3 = [0, Math.sin(a), Math.cos(a)];
    const put = (u: number, v: number): Vec3 => [
      c[0] + u * 0.125,
      c[1] + tangent[1] * 0.0862 + out[1] * v * 0.066,
      c[2] + tangent[2] * 0.0862 + out[2] * v * 0.066,
    ];
    // What rises is full.
    const full = Math.cos(a) > -0.2 && Math.sin(a) > -0.7;
    if (full) glaze(d, [0.16, 0.4, 0.38]);
    else matt(d, [0.1, 0.08, 0.06]);
    d.quad(put(1, -1), put(1, 1), put(-1, 1), put(-1, -1));
    d.quad(put(-1, -1), put(-1, 1), put(1, 1), put(1, -1));
  }
  iron(d);
  rod(d, [x - 0.46, cy, 0], [x + 0.46, cy, 0], 0.045, 10);
  wet(d, 0.6);
  rod(d, [x - 0.24, cy, 0], [x + 0.24, cy, 0], 0.12, 12);
  for (const side of [-1, 1]) {
    const o = x + side * 0.38;
    grey(d, 0.9, 0.4 + side * 0.2);
    for (const s of [-1, 1])
      plank(d, [o, 0.05, s * 0.58], [o, cy + 0.02, s * 0.06], 0.09, 0.09, [1, 0, 0], {
        bevel: 0.008,
      });
    slab(d, o, 0.72, 0, 0.03, 0.8, 0.42, 0, flat);
    slab(d, o, cy - 0.06, 0, 0.055, cy + 0.08, 0.1, 0, { bevel: 0.01 });
  }
}

/** Bamboo that swims, with a bed on it. */
function raft(d: Draft, rng: Random, long: number, wide: number, fill: (o: Draft) => void): void {
  const count = Math.round((wide * 2) / 0.075);
  for (let k = 0; k <= count; k++) {
    const b = -wide + (k / count) * wide * 2;
    const g = rng.range(0.85, 1.12);
    matt(d, [0.72 * g, 0.6 * g, 0.3 * g]);
    const e = rng.range(-0.03, 0.03);
    rod(d, [-long + e, 0.012, b], [long + e, 0.012, b], 0.034, 6);
  }
  matt(d, [0.5, 0.36, 0.2]);
  for (const s of [-0.8, 0.8])
    rod(d, [s * long, 0.045, -wide - 0.04], [s * long, 0.045, wide + 0.04], 0.018, 5);
  d.use('planter', [0.5, 0.6, 0.36], 0.4, 0.3);
  slab(d, 0, 0.03, 0, long * 0.72, 0.075, wide * 0.86, 0, { bevel: 0.02 });
  fill(d.at(0, 0.07, 0, 0));
}

/** Duckweed: a green skin on the water that falls apart at its edge. */
function duckweed(d: Draft, rng: Random, x: number, y: number, z: number, r: number): void {
  const wave = rng.range(0, 6);
  const out = (a: number): number =>
    r * (1 + 0.22 * Math.sin(a * 2 + wave) + 0.14 * Math.sin(a * 5 + wave * 2));
  for (const [q, tint, up] of [
    [1, [0.34, 0.54, 0.12], 0],
    [0.7, [0.42, 0.64, 0.16], 0.0012],
  ] as const) {
    glaze(d, tint);
    const n = 20;
    const first = d.vertex(x, y + up, z, 0, 1, 0, 0.55, 1.5);
    for (let k = 0; k < n; k++) {
      const a = (-k / n) * TAU;
      d.vertex(
        x + Math.cos(a) * out(a) * q,
        y + up,
        z + Math.sin(a) * out(a) * q,
        0,
        1,
        0,
        0.55,
        1.5,
      );
    }
    for (let k = 0; k < n; k++) d.out.triangle(first, first + 1 + k, first + 1 + ((k + 1) % n));
  }
  for (let k = 0; k < Math.round(r * 90); k++) {
    const a = rng.range(0, TAU);
    const q = out(a) * rng.range(0.4, 1.5);
    const s = rng.range(0.008, 0.016);
    glaze(d, vary(rng, [0.46, 0.7, 0.2], 0.2));
    const [px, pz] = [x + Math.cos(a) * q, z + Math.sin(a) * q];
    d.quad(
      [px - s, y + 0.003, pz],
      [px, y + 0.003, pz + s],
      [px + s, y + 0.003, pz],
      [px, y + 0.003, pz - s],
    );
  }
}

const POND = 2.1;
/** The boxes of the cascade stand on an arc behind the pond, the highest one on the right. */
const ARC = { r: 2.68, from: 4.5, step: 0.257, count: 11 } as const;
const boxAt = (k: number): { a: number; x: number; z: number; top: number } => {
  const a = ARC.from - k * ARC.step;
  return { a, x: Math.cos(a) * ARC.r, z: Math.sin(a) * ARC.r, top: 2.04 - k * 0.144 };
};

export function pond(x: number, z: number): Piece {
  const wx = -0.42;
  const r = 1.08;
  const cy = 1.4;
  const parts = 14;
  return {
    x,
    z,
    large: true,
    more: [
      ...Array.from({ length: parts }, (_, k) => {
        const a = (k / parts) * TAU;
        const q = POND * shore(a);
        return {
          x: Math.cos(a) * (q - 0.13),
          z: Math.sin(a) * (q - 0.13),
          turn: a,
          hx: 0.17,
          hz: Math.tan(Math.PI / parts) * q,
          top: 0.52,
        };
      }),
      { x: 0, z: 0, hx: 1.45, hz: 1.45, top: 0.5 },
      { x: 0, z: 0, turn: Math.PI / 4, hx: 1.45, hz: 1.45, top: 0.5 },
      { x: wx, z: 0, hx: 0.42, hz: r, top: 2.4 },
      ...Array.from({ length: ARC.count }, (_, k) => {
        const { a, x: bx, z: bz, top } = boxAt(k);
        return { x: bx, z: bz, turn: a, hx: 0.21, hz: 0.33, top };
      }),
    ],
    glow: { x: 1, y: 1.6, power: 0.9 },
    draw(d, rng) {
      // Stakes, rammed into the ground side by side
      const stakes = circle(POND, 116, shore);
      stakes.forEach((e, k) => {
        const tall = 0.47 + rng.range(0, 0.07) + (k % 13 === 0 ? 0.12 : 0);
        const q = rng.range(0.054, 0.064);
        grey(d, rng.range(0.78, 1.1), rng.next());
        d.tube(
          [
            [e.x, 0, e.z],
            [e.x, tall, e.z],
          ],
          q,
          6,
        );
        matt(d, [0.62, 0.52, 0.38]);
        disc(d, e.x, tall, e.z, q, 6);
      });
      const ring = circle(POND, 54, shore);
      matt(d, [0.62, 0.48, 0.28]);
      for (const y of [0.33, 0.37])
        d.tube(
          [...ring, ring[0]!].map((e): Vec3 => [e.x + e.nx * 0.066, y, e.z + e.nz * 0.066]),
          0.014,
          4,
        );
      water(d, ring, 0.03, LEVEL, { ...EVEN, tint: [0.46, 0.8, 0.44], rows: 4 });
      for (let k = 0; k < 13; k++) {
        const a = k * 2.4;
        const q = 0.35 + 1.35 * Math.sqrt((k + 0.5) / 13);
        const [px, pz] = [Math.cos(a) * q, Math.sin(a) * q];
        if (px < 0.1 && Math.abs(pz) < 1.2) continue;
        carp(d.at(px, LEVEL, pz, a + 1.7 + rng.range(-0.6, 0.6)), rng, rng.range(0.2, 0.44), k);
      }
      duckweed(d, rng, 0.62, LEVEL + 0.004, 1.62, 0.3);
      duckweed(d, rng, 1.62, LEVEL + 0.004, 0.96, 0.24);
      duckweed(d, rng, 1.36, LEVEL + 0.004, -1.16, 0.26);
      duckweed(d, rng, 0.1, LEVEL + 0.004, -1.66, 0.2);
      for (const [px, pz, q] of [
        [1.66, -0.3, 0.15],
        [1.5, -0.56, 0.12],
        [1.76, 0.06, 0.1],
        [0.9, -1.5, 0.13],
        [1.12, 1.4, 0.12],
      ] as const)
        pad(d.at(px, LEVEL + 0.002, pz, px * 7), q, rng.range(0.85, 1.2));
      frog(d.at(1.64, LEVEL + 0.012, -0.3, 0.3), 0.85);
      for (const [px, pz, tall] of [
        [-1.35, 1.0, 1.5],
        [-1.6, 0.4, 1.3],
        [-1.45, -1.0, 1.4],
      ] as const)
        reedmace(d, rng, px, LEVEL - 0.03, pz, tall, { blades: 9, cobs: 3, spread: 0.12 });

      // Beds that swim
      raft(d.at(0.86, LEVEL, 0.52, 0.35), rng, 0.46, 0.24, (o) => {
        for (let k = 0; k < 6; k++)
          crop(
            o.at(-0.24 + Math.floor(k / 2) * 0.24, 0, (k % 2) * 0.22 - 0.11, k),
            rng,
            k % 4 === 1 ? 'red' : 'green',
          );
      });
      raft(d.at(0.92, LEVEL, -0.62, -0.3), rng, 0.42, 0.23, (o) => {
        for (const s of [-0.17, 0.13]) cress(o.at(s, 0, 0, 0), rng, 0.155, 34, 0.07);
      });

      scoopWheel(d, wx, cy, r);
      // Drops below the wheel, and the water that the highest bucket gives away
      for (const s of [-0.5, 0.4]) ripple(d, wx + 0.42, LEVEL, s, 0.13);
      const high = 2.26;
      const side = wx - 0.44;
      overflow(d.at(wx - 0.1, 0, -0.1, Math.PI), rng, [0.06, cy + r - 0.06, 0], 0.075, high, {
        reach: 0.24,
        strands: 7,
      });
      const first = boxAt(0);
      const ways: readonly Vec3[] = [
        [side, high, 0.3],
        [side, high - 0.05, -1.35],
        [first.x + 0.06, first.top + 0.05, first.z + 0.3],
      ];
      chute(d, ways[0]!, ways[1]!, 0.12, 0.2);
      chute(d, [side, high - 0.055, -1.28], ways[2]!, 0.12, 0.7);
      grey(d, 0.85, 0.5);
      for (const pz of [0.05, -1.25])
        for (const s of [-1, 1])
          plank(
            d,
            [side + s * 0.24, 0.05, pz],
            [side + s * 0.125, high - 0.06, pz],
            0.06,
            0.05,
            [0, 0, 1],
            flat,
          );

      for (let k = 0; k < ARC.count; k++) {
        const { a, x: bx, z: bz, top } = boxAt(k);
        const own = d.at(bx, 0, bz, a);
        const low = top - 0.25;
        const tone = 0.9 + ((k * 5) % 4) * 0.06;
        grey(own, tone, (k * 0.31) % 1);
        for (const s of [-1, 1]) slab(own, s * 0.19, low, 0, 0.013, top, 0.31, 0, flat);
        for (const s of [-1, 1]) slab(own, 0, low, s * 0.3, 0.18, top - 0.012, 0.013, 0, flat);
        slab(own, 0, low, 0, 0.18, low + 0.02, 0.29, 0, flat);
        grey(own, tone * 0.85, (k * 0.31 + 0.4) % 1);
        // One post in the middle, with arms that carry the box
        slab(own, 0, 0, 0, 0.055, low, 0.055, 0, { bevel: 0.01 });
        slab(own, 0, low - 0.05, 0, 0.03, low, 0.27, 0, flat);
        const arm = Math.min(0.3, low - 0.08);
        for (const s of [-1, 1])
          plank(
            own,
            [0, low - arm, s * 0.05],
            [0, low - 0.03, s * 0.24],
            0.05,
            0.04,
            [1, 0, 0],
            flat,
          );
        stream(own, [0, top - 0.035, 0.288], [0, top - 0.035, -0.288], 0.177);
        GREENS[k]!(own.at(0, top - 0.04, 0, 0), rng);
        sign(own, -0.19, top - 0.02, 0.23, Math.PI, CREAM);
        // On to the next box, and from the last one back to the fish
        const next = k + 1 < ARC.count ? boxAt(k + 1).top - 0.03 : 0;
        if (next) {
          const fall = own.at(0, 0, 0, -Math.PI / 2);
          overflow(fall, rng, [0.31, top - 0.02, 0], 0.055, next, { reach: 0.07, strands: 4 });
          foam(fall, rng, next, 2, (t) => [0.4, (t - 0.5) * 0.08], 0.018);
        }
      }
      const last = boxAt(ARC.count - 1);
      const end = d.at(last.x, 0, last.z, last.a + Math.PI);
      chute(end, [0.17, last.top - 0.03, 0], [0.86, last.top - 0.055, 0], 0.075, 0.4);
      overflow(end, rng, [0.86, last.top - 0.055, 0], 0.055, LEVEL, { reach: 0.1, strands: 5 });
      foam(end, rng, LEVEL, 5, (t) => [0.98, (t - 0.5) * 0.12], 0.03);
      for (const q of [0.12, 0.2]) ripple(end, 1.0, LEVEL, 0, q);
      matt(d, shade(CREAM, 0.7));
      orb(d, side, high + 0.06, 0.31, 0.018, { sides: 6, rows: 4 });
    },
  };
}
