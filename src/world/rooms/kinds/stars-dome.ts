import type { Random } from '../../random.ts';
import { type Board, orb, rod, rope, slab, strokes } from '../../street/craft.ts';
import { brass, glow, wood } from '../../street/kinds.ts';
import { disc, face, hoop, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { puff } from './home-cloth.ts';
import { cloth, CREAM, flat, glaze, matt, mix, shade, SUN, turned } from './home-things.ts';
import { FIGURES } from './stars-sky.ts';

/** The tent of stars, the ball with two thousand holes, and everything to lie and sit on. */

export const PLUM: Vec3 = [0.36, 0.14, 0.36];
export const ROSE: Vec3 = [0.88, 0.4, 0.36];
export const OCHRE: Vec3 = [0.92, 0.62, 0.22];
export const MINT: Vec3 = [0.4, 0.7, 0.6];
const DARK: Vec3 = [0.075, 0.055, 0.24];

/** What one hole of the ball throws on a cloth. It is bright only while the lamp is on. */
const dot = (d: Draft, k: number): void =>
  void d.use(
    'emissive',
    k % 11 === 0 ? [1, 0.62, 0.4] : k % 4 === 0 ? [0.72, 0.84, 1] : [1, 0.95, 0.82],
    0,
    0.5,
  );

/** Tent of dark cloth below the ceiling. Its height is `low` at the rim, and it is round inside. */
export function starTent(room: Room, x: number, z: number, r: number, low: number): Piece {
  const top = room.height - 0.05;
  const at = (q: number): number => low + (top - low) * Math.sqrt(Math.max(0, 1 - q * q));
  return {
    x,
    z,
    large: true,
    draw(d, rng) {
      const n = 48;
      const rows = 7;
      const line = (j: number): number => Math.sin(((j / rows) * Math.PI) / 2);
      const put = (i: number, j: number, p: Float64Array, lift: number): void => {
        const a = (i / n) * TAU;
        const q = line(j);
        p.set([Math.cos(a) * r * q, at(q) + lift, Math.sin(a) * r * q, a * 2, q * 3]);
      };
      // Inside: lighter towards the rim, as the sky above a city
      d.use('plaster', [1, 1, 1], 0, 0.4);
      d.grid(
        n,
        rows,
        true,
        (i, j, p) => put(n - i, j, p, 0),
        (_, j) => mix(DARK, [0.26, 0.16, 0.56], (j / rows) ** 3),
      );
      // Outside, which shows from the walls: stripes in two warm colours
      for (let i = 0; i < n; i++) {
        cloth(d, i % 6 < 3 ? ROSE : CREAM);
        const e = (k: number, q: number, y: number): Vec3 => {
          const a = (k / n) * TAU;
          return [Math.cos(a) * q, y, Math.sin(a) * q];
        };
        const [q1, y1] = [r * 0.93, at(0.93) + 0.05];
        d.quad(e(i, r + 0.012, low), e(i, q1, y1), e(i + 1, q1, y1), e(i + 1, r + 0.012, low));
        // Hem with points
        const mid = i + 0.5;
        for (const s of [1, -1]) {
          const o = r + 0.014 + s * 0.002;
          const points = [e(i, o, low + 0.03), e(mid, o, low - 0.13), e(i + 1, o, low + 0.03)];
          const a = ((i + 0.5) / n) * TAU;
          face(d, points, Math.cos(a) * s, 0, Math.sin(a) * s);
        }
      }
      wood(d, 0.4);
      d.tube(hoop(0, low + 0.03, 0, r + 0.01, n), 0.019, 6);
      brass(d);
      for (let k = 0; k < 24; k++) {
        const a = ((k + 0.25) / 24) * TAU;
        orb(d, Math.cos(a) * (r + 0.016), low - 0.135, Math.sin(a) * (r + 0.016), 0.016, {
          sides: 6,
          rows: 4,
        });
      }
      rope(d);
      for (let k = 0; k < 8; k++) {
        const a = ((k + 0.5) / 8) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        rod(d, [c * r, low + 0.04, s * r], [c * (r + 0.24), room.height, s * (r + 0.24)], 0.007, 4);
      }

      // The stars. Each one lies on the cloth and looks at the ball.
      const star = (a: number, q: number, size: number, points = 2): void => {
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const o = at(q) - 0.006;
        const slope = (at(Math.max(0, q - 0.02)) - at(Math.min(0.995, q + 0.02))) / (0.04 * r);
        const l = Math.hypot(1, slope);
        const [u, v]: Vec3[] = [
          [-s, 0, c],
          [c / l, -slope / l, s / l],
        ] as [Vec3, Vec3];
        const to = (e: number, f: number): Vec3 => [
          c * r * q + u![0] * e + v![0] * f,
          o + v![1] * f,
          s * r * q + u![2] * e + v![2] * f,
        ];
        if (points === 2) face(d, [to(-size, 0), to(0, -size), to(size, 0), to(0, size)], 0, -1, 0);
        else
          face(
            d,
            Array.from({ length: points * 2 }, (_, i) => {
              const h = i % 2 ? size * 0.38 : size;
              const b = (i / (points * 2)) * TAU;
              return to(Math.cos(b) * h, Math.sin(b) * h);
            }),
            0,
            -1,
            0,
          );
      };
      for (let k = 0; k < 560; k++) {
        const own = k > 330;
        dot(d, k);
        let [px, pz] = [rng.range(-1, 1), rng.range(-1, 1)];
        // The milky way crosses the whole tent.
        if (own) {
          const t = rng.range(-1, 1);
          const off = rng.range(-0.17, 0.17) * rng.next() * 1.6;
          [px, pz] = [t * 0.8 - off * 0.6, t * 0.6 + off * 0.8 + 0.14 * Math.sin(t * 3)];
        }
        const q = Math.hypot(px, pz);
        if (q > 0.965) continue;
        const big = k % 23 === 0;
        star(Math.atan2(pz, px), q, big ? 0.04 : rng.range(0.007, 0.017), big ? 4 : 2);
      }
      // Two pictures that everybody finds first
      for (const [kind, cx, cz, size] of [
        ['whale', 0.36, -0.42, 0.34],
        ['tree', -0.34, 0.42, 0.34],
      ] as const) {
        const [points, ways] = FIGURES[kind];
        const place = ([a, b]: Vec2): Vec2 => [cx + b * size, cz + a * size];
        matt(d, [0.62, 0.5, 1.05]);
        for (const way of ways)
          for (let i = 1; i < way.length; i++) {
            const [a, b] = [place(points[way[i - 1]!]!), place(points[way[i]!]!)];
            d.tube(
              [0, 0.5, 1].map((t): Vec3 => {
                const [u, v] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
                return [u * r, at(Math.hypot(u, v)) - 0.004, v * r];
              }),
              0.0035,
              3,
            );
          }
        points.forEach((p, k) => {
          dot(d, k * 4 + 1);
          const [u, v] = place(p);
          star(Math.atan2(v, u), Math.hypot(u, v), k % 3 ? 0.026 : 0.04, 4);
        });
      }
    },
  };
}

/** Points of light that miss the tent and land on the walls. */
export function wallStars(room: Room, x: number, z: number, high: number): Piece {
  const { x0, x1, z0, z1, door } = room;
  return {
    x: 0,
    z: 0,
    draw(d, rng) {
      for (let k = 0; k < 300; k++) {
        const a = rng.range(0, TAU);
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const [tx, tz] = [c > 0 ? (x1 - x) / c : (x0 - x) / c, s > 0 ? (z1 - z) / s : (z0 - z) / s];
        const t = Math.min(tx, tz);
        const y = high + t * Math.tan(rng.range(-0.02, 0.19));
        if (y > 2.62 || y < 0.98) continue;
        const [px, pz] = [x + c * t, z + s * t];
        const front = tx < tz && c > 0;
        // Not on the windows and the door
        if (front && room.windows.some((w) => Math.abs(w.z - pz) < w.half + 0.2)) continue;
        if (front && Math.abs(door.z - pz) < 1.5) continue;
        const e = rng.range(0.009, 0.02) * (k % 17 === 0 ? 1.9 : 1);
        dot(d, k);
        // The more it hits a wall from the side, the longer it gets.
        const w = e / Math.max(0.35, tx < tz ? Math.abs(c) : Math.abs(s));
        const n: Vec3 = tx < tz ? [-Math.sign(c), 0, 0] : [0, 0, -Math.sign(s)];
        const u: Vec3 = [Math.abs(n[2]), 0, Math.abs(n[0])];
        const o: Vec3 = [px + n[0] * 0.012, y, pz + n[2] * 0.012];
        const to = (f: number, g: number): Vec3 => [o[0] + u[0] * f, y + g, o[2] + u[2] * f];
        face(d, [to(-w, 0), to(0, -e), to(w, 0), to(0, e)], ...n);
      }
    },
  };
}

/** The lamp that makes the stars: a ball of tin on a stand, and every hole is made by hand. */
export function starBall(x: number, z: number): Piece {
  const y = 0.98;
  const r = 0.31;
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.34, hz: 0.34, top: 1.28 },
    glow: { y: y + 0.42, power: 1.7 },
    draw(d, rng) {
      wood(d, 0.3);
      turned(
        d,
        0,
        0,
        0,
        [
          [0.44, 0],
          [0.44, 0.05],
          [0.4, 0.08],
          [0.12, 0.12],
          [0.07, 0.3],
          [0.1, 0.46],
          [0.2, 0.5],
          [0.2, 0.53],
          [0, 0.53],
        ],
        26,
      );
      brass(d);
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * TAU + 0.4;
        d.tube(
          Array.from({ length: 6 }, (_, i): Vec3 => {
            const t = i / 5;
            const q = 0.06 + (r + 0.05 - 0.06) * Math.sin((t * Math.PI) / 2);
            return [Math.cos(a) * q, 0.52 + (y - 0.52) * t ** 1.3, Math.sin(a) * q];
          }),
          0.014,
          6,
        );
      }
      d.tube(hoop(0, y, 0, r + 0.045, 36), 0.016, 6);
      for (const s of [-1, 1]) rod(d, [0, y, s * r * 0.96], [0, y, s * (r + 0.07)], 0.02, 8);
      const on = (a: number, b: number, q: number): Vec3 => [
        Math.cos(a) * Math.cos(b) * q,
        y + Math.sin(b) * q,
        Math.sin(a) * Math.cos(b) * q,
      ];
      const [sides, rows] = [26, 16];
      glaze(d, [0.12, 0.16, 0.4]);
      d.grid(
        sides,
        rows,
        true,
        (i, j, p) => {
          p.set(on((-(i % sides) / sides) * TAU, (j / rows - 0.5) * Math.PI, r));
          p[3] = 0.55;
          p[4] = 1.5;
        },
        (i, j) => shade([0.13, 0.17, 0.42], 0.9 + 0.2 * (((i % sides) * 3 + j * 5) % 4) * 0.33),
      );
      brass(d);
      d.tube(hoop(0, y, 0, r + 0.004, 40, [1, 0, 0], [0, 1, 0]), 0.006, 4);
      // Holes in rings, close to each other, and a few large ones between them
      const count = 260;
      for (let k = 0; k < count; k++) {
        const b = Math.asin(((k + 0.5) / count) * 1.84 - 0.92);
        const a = k * 2.39996 + rng.range(-0.1, 0.1);
        const e = k % 13 === 0 ? 0.0125 : 0.0062;
        const w = e / Math.cos(b);
        const q = r * 1.006;
        d.use('emissive', [1, 0.9, 0.68], 0, 0.7);
        d.quad(on(a + w / r, b, q), on(a, b - e / r, q), on(a - w / r, b, q), on(a, b + e / r, q));
      }
    },
  };
}

const DYES: readonly Vec3[] = [
  ROSE,
  [0.24, 0.34, 0.68],
  OCHRE,
  PLUM,
  MINT,
  [0.86, 0.6, 0.56],
  [0.46, 0.34, 0.72],
];

/** Round carpet with a wreath of long cushions: heads to the outside, feet to the middle. */
export function dreamers(x: number, z: number, r: number, free: readonly number[]): Piece {
  const count = 15;
  const places = Array.from({ length: count }, (_, k) => (k / count) * TAU).filter((a) =>
    free.every((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) > 0.2),
  );
  return {
    x,
    z,
    large: true,
    more: places.map((a) => ({
      x: Math.cos(a) * (r - 0.86),
      z: Math.sin(a) * (r - 0.86),
      turn: a,
      hx: 0.72,
      hz: 0.26,
      top: 0.11,
      walkable: true,
    })),
    draw(d, rng) {
      const rings: readonly (readonly [number, Vec3])[] = [
        [r + 0.16, OCHRE],
        [r + 0.08, [0.3, 0.13, 0.34]],
        [r - 0.32, [0.42, 0.2, 0.46]],
        [1.02, OCHRE],
        [0.96, [0.24, 0.12, 0.34]],
        [0.62, ROSE],
      ];
      rings.forEach(([q, tint], k) => {
        cloth(d, tint);
        disc(d, 0, 0.006 + k * 0.0016, 0, q, 48);
      });
      cloth(d, OCHRE);
      const flatBoard: Board = { o: [0, 0.0165, 0], right: [0, 0, 1], up: [1, 0, 0] };
      for (let k = 0; k < 30; k++) {
        const a = (k / 30) * TAU;
        const [px, py] = [Math.sin(a) * (r - 0.12), Math.cos(a) * (r - 0.12)];
        const e = k % 2 ? 0.05 : 0.085;
        strokes(
          d,
          flatBoard,
          [
            [
              [px - e, py],
              [px + e, py],
            ],
            [
              [px, py - e],
              [px, py + e],
            ],
          ],
          0.011,
        );
      }
      places.forEach((a, k) => {
        const own = d.at(Math.cos(a) * (r - 0.86), 0.016, Math.sin(a) * (r - 0.86), a);
        const tint = DYES[k % DYES.length]!;
        const tilt = rng.range(-0.04, 0.04);
        const u: Vec3 = [Math.sin(tilt), 0, Math.cos(tilt)];
        const v: Vec3 = [Math.cos(tilt), 0, -Math.sin(tilt)];
        // The mattress, sewn in three parts, and a pillow at the outer end
        for (const [e, h] of [
          [-0.46, 0.25],
          [0.0, 0.25],
          [0.46, 0.25],
        ] as const)
          puff(own, [e * v[0], 0.055, e * v[2]], u, v, [0.27, h, 0.058], tint, k % 3 === 1, 0.4);
        puff(
          own,
          [0.56, 0.15, 0.01],
          u,
          v,
          [0.2, 0.13, 0.055],
          DYES[(k + 3) % DYES.length]!,
          false,
          0.5,
        );
        if (k % 4 === 2) {
          // Somebody has left a blanket.
          cloth(own, mix(tint, CREAM, 0.6), true);
          slab(own, -0.42, 0.105, 0, 0.19, 0.14, 0.2, 0.25, { bevel: 0.016 });
        }
      });
    },
  };
}

/** Bench that follows the carpet, for everybody who would rather sit. */
export function roundBench(x: number, z: number, r: number, from: number, to: number): Piece {
  const steps = Math.round(((to - from) * r) / 0.62);
  const spots = Array.from({ length: steps }, (_, k) => from + ((k + 0.5) / steps) * (to - from));
  const half = (((to - from) / steps) * (r + 0.24)) / 2;
  return {
    x,
    z,
    large: true,
    more: spots.flatMap((a) => [
      {
        x: Math.cos(a) * (r + 0.24),
        z: Math.sin(a) * (r + 0.24),
        turn: a,
        hx: 0.24,
        hz: half,
        top: 0.46,
        walkable: true,
      },
      {
        x: Math.cos(a) * (r + 0.52),
        z: Math.sin(a) * (r + 0.52),
        turn: a,
        hx: 0.06,
        hz: half * 1.1,
        top: 0.84,
      },
    ]),
    draw(d) {
      const n = steps * 4;
      const at = (i: number, q: number, y: number): Vec3 => {
        const a = from + (i / n) * (to - from);
        return [Math.cos(a) * q, y, Math.sin(a) * q];
      };
      // Outline from the front edge over the seat and up the back
      const line: readonly (readonly [q: number, y: number, tone: number])[] = [
        [r + 0.03, 0, 0.6],
        [r + 0.03, 0.1, 0.6],
        [r, 0.12, 1],
        [r - 0.005, 0.4, 1],
        [r + 0.03, 0.455, 1.05],
        [r + 0.24, 0.47, 1.1],
        [r + 0.43, 0.455, 0.95],
        [r + 0.45, 0.5, 0.8],
        [r + 0.48, 0.78, 1.05],
        [r + 0.52, 0.84, 1.1],
        [r + 0.57, 0.8, 1],
        [r + 0.58, 0, 0.75],
      ];
      cloth(d, [1, 1, 1]);
      d.grid(
        n,
        line.length - 1,
        false,
        (i, j, p) => {
          const [q, y] = line[line.length - 1 - j]!;
          p.set(at(i, q, y));
          p[3] = 0.1;
          p[4] = i * 0.05;
        },
        (i, j) => {
          const tone = line[line.length - 1 - j]![2] * (i % 4 === 0 ? 0.82 : 1);
          return shade([0.2, 0.28, 0.6], tone);
        },
      );
      for (const [i, s] of [
        [0, -1],
        [n, 1],
      ] as const) {
        const a = from + (i / n) * (to - from);
        cloth(d, [0.17, 0.24, 0.52]);
        // Seat and back apart, because together they are not convex
        const n3: Vec3 = [-Math.sin(a) * s, 0, Math.cos(a) * s];
        face(
          d,
          line
            .slice(1, 7)
            .map(([q, y]) => at(i, q, y))
            .concat([at(i, r + 0.44, 0), at(i, r + 0.03, 0)]),
          ...n3,
        );
        face(
          d,
          line
            .slice(6, 12)
            .map(([q, y]) => at(i, q, y))
            .concat([at(i, r + 0.44, 0)]),
          ...n3,
        );
      }
      spots.forEach((a, k) => {
        if (k % 2) return;
        const o = d.at(Math.cos(a) * (r + 0.38), 0.6, Math.sin(a) * (r + 0.38), a + Math.PI);
        puff(
          o,
          [0, 0, 0],
          [0, 0.96, 0.02],
          [0, 0, 1],
          [0.17, 0.17, 0.06],
          DYES[(k * 3) % 7]!,
          k % 4 === 0,
        );
      });
    },
  };
}

/** Lamp of folded paper in the shape of a star. */
export function starLamp(
  room: Room,
  x: number,
  z: number,
  y: number,
  r: number,
  power: number,
  turn = 0,
): Piece {
  return {
    x,
    z,
    turn,
    glow: { y: y - r - 0.05, power },
    draw(d) {
      const tip = (k: number): Vec3 => {
        const q = k % 2 ? r * 0.42 : r;
        const a = (k / 10) * TAU + Math.PI / 2;
        return [0, y + Math.sin(a) * q, Math.cos(a) * q];
      };
      for (let k = 0; k < 10; k++) {
        const [a, b] = [tip(k), tip(k + 1)];
        d.use('emissive', k % 2 ? [1, 0.7, 0.36] : [1, 0.8, 0.5], 0, 0.34);
        for (const s of [1, -1]) face(d, [a, b, [s * r * 0.3, y, 0]], s, 0, 0);
      }
      matt(d, SUN);
      d.tube(
        Array.from({ length: 11 }, (_, k) => tip(k)),
        0.005,
        3,
      );
      rope(d);
      rod(d, [0, y + r, 0], [0, room.height, 0], 0.005, 4);
    },
  };
}

/** Candles in jars and on saucers, for the ten minutes without any lamp. */
export function candles(
  d: Draft,
  rng: Random,
  y: number,
  spots: readonly (readonly [x: number, z: number])[],
): void {
  spots.forEach(([x, z], k) => {
    const tall = rng.range(0.07, 0.15);
    glaze(d, DYES[(k * 3 + 1) % 7]!);
    turned(
      d,
      x,
      y,
      z,
      [
        [0.05, 0],
        [0.068, 0.012],
        [0.064, 0.016],
        [0, 0.01],
      ],
      12,
    );
    matt(d, [0.96, 0.9, 0.76]);
    turned(
      d,
      x,
      y,
      z,
      [
        [0.03, 0.01],
        [0.029, tall],
        [0.022, tall + 0.004],
        [0, tall - 0.002],
      ],
      10,
    );
    glow(d);
    orb(d, x, y + tall + 0.022, z, 0.009, { sides: 6, rows: 5, tall: 2 });
  });
}

/** Low table for candles between the chairs or below a window. */
export function candleTable(x: number, z: number, r: number, tall: number, count: number): Piece {
  return {
    x,
    z,
    solid: { hx: r * 0.9, hz: r * 0.9, top: tall },
    glow: { y: tall + 0.3, power: 1.1 },
    draw(d, rng) {
      wood(d, 0.5);
      turned(
        d,
        0,
        0,
        0,
        [
          [r * 0.7, 0],
          [r * 0.66, 0.03],
          [r * 0.2, 0.06],
          [r * 0.16, tall - 0.08],
          [r * 0.8, tall - 0.035],
          [r, tall - 0.03],
          [r, tall],
          [0, tall],
        ],
        22,
      );
      candles(
        d,
        rng,
        tall,
        Array.from({ length: count }, (_, k) => {
          const a = k * 2.4;
          const q = r * 0.72 * Math.sqrt((k + 0.3) / count);
          return [Math.cos(a) * q, Math.sin(a) * q] as const;
        }),
      );
      wood(d, 0.5);
      slab(d, r * 0.62, tall, -r * 0.55, 0.03, tall + 0.014, 0.045, 0.5, flat);
    },
  };
}
