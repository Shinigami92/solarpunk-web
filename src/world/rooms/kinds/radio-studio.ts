import { iron, orb, plank, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { curve, hoop, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { shelves } from '../furniture.ts';
import type { Piece } from '../room.ts';
import { drawn } from './home-drawings.ts';
import {
  cloth,
  CORAL,
  CREAM,
  flat,
  glaze,
  matt,
  onWallRound,
  shade,
  SUN,
  TEAL,
  turned,
} from './home-things.ts';
import { capsule, chrome, DARK, headphones } from './radio-desk.ts';
import { reel } from './radio-tape.ts';
import { hanging } from './study-paper.ts';
import { posed } from './workshop-things.ts';

/** The loud studio of Samira: foam that grew, tapes full of quiet, and a band without power. */

/** Foam that swallows the echo. It has grown from mushrooms, in waves. Its back is at x = 0. */
export function foamWall(
  x: number,
  y: number,
  z: number,
  turn: number,
  [columns, rows]: Vec2,
  tints: readonly Vec3[],
  size = 0.72,
): Piece {
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d) {
      for (let r = 0; r < rows; r++)
        for (let k = 0; k < columns; k++) {
          const [b, v] = [(k - (columns - 1) / 2) * size, (r - (rows - 1) / 2) * size];
          const half = size / 2 - 0.008;
          const across = (k + r) % 2 === 0;
          const tint = tints[(k * 2 + r) % tints.length]!;
          d.use('fabric', tint, 0.1, 0.05);
          const steps = 8;
          const at = (t: number): number => 0.045 + 0.034 * Math.cos(t * Math.PI * 4);
          // Waves run from side to side on one panel, and upwards on the next.
          for (let i = 0; i < steps * 2; i++) {
            const [p, q] = [i / steps - 1, (i + 1) / steps - 1];
            const [g, h] = [at(p), at(q)];
            if (across)
              d.quad(
                [g, v + p * half, b + half],
                [g, v + p * half, b - half],
                [h, v + q * half, b - half],
                [h, v + q * half, b + half],
              );
            else
              d.quad(
                [h, v - half, b + q * half],
                [g, v - half, b + p * half],
                [g, v + half, b + p * half],
                [h, v + half, b + q * half],
              );
          }
          // The edges are closed, as they can be seen from the side.
          d.use('fabric', shade(tint, 0.8), 0.1, 0.05);
          const [low, high, near, far, e] = [v - half, v + half, b + half, b - half, at(1)];
          const strip = (from: number, to: number): void => {
            const [p, q, g, h] = [from * half, to * half, at(from), at(to)];
            if (across) {
              d.quad([0, v + p, near], [g, v + p, near], [h, v + q, near], [0, v + q, near]);
              d.quad([0, v + q, far], [h, v + q, far], [g, v + p, far], [0, v + p, far]);
            } else {
              d.quad([0, high, b + p], [0, high, b + q], [h, high, b + q], [g, high, b + p]);
              d.quad([g, low, b + p], [h, low, b + q], [0, low, b + q], [0, low, b + p]);
            }
          };
          for (let i = 0; i < steps * 2; i++) strip(i / steps - 1, (i + 1) / steps - 1);
          if (across) {
            d.quad([0, high, far], [0, high, near], [e, high, near], [e, high, far]);
            d.quad([e, low, far], [e, low, near], [0, low, near], [0, low, far]);
          } else {
            d.quad([0, low, near], [e, low, near], [e, high, near], [0, high, near]);
            d.quad([0, high, far], [e, high, far], [e, low, far], [0, low, far]);
          }
        }
    },
  };
}

/** Screen of foam on wheels, which is pushed between a band and its neighbours. It looks along x. */
export function foamScreen(x: number, z: number, turn: number, tints: readonly Vec3[]): Piece {
  const [half, tall] = [0.62, 1.42];
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.12, hz: half, top: tall },
    draw(d, rng) {
      wood(d, 0.5);
      for (const s of [-1, 1]) {
        slab(d, 0, 0.08, s * (half - 0.02), 0.05, tall, 0.02, 0, { bevel: 0.006 });
        slab(d, 0, 0.05, s * (half - 0.1), 0.2, 0.09, 0.03, 0, { bevel: 0.008 });
        for (const a of [-1, 1]) {
          matt(d, DARK);
          rod(
            d,
            [a * 0.17, 0.03, s * (half - 0.1) - 0.012],
            [a * 0.17, 0.03, s * (half - 0.1) + 0.012],
            0.03,
            9,
          );
          wood(d, 0.5);
        }
      }
      for (const y of [0.12, tall - 0.03]) slab(d, 0, y, 0, 0.05, y + 0.03, half - 0.04, 0, flat);
      const size = (half * 2 - 0.09) / 2;
      for (const back of [0, Math.PI])
        foamWall(0, 0, 0, 0, [2, 2], tints, size).draw(d.at(0, 0.15 + size, 0, back), rng);
    },
  };
}

/** Cables that run over the floor, held down by tape. */
export function cables(lines: readonly (readonly [Vec3, readonly Vec2[]])[]): Piece {
  return {
    x: 0,
    z: 0,
    draw(d) {
      for (const [tint, points] of lines) {
        const path = curve(
          points.map(([x, z]): Vec3 => [x, 0.012, z]),
          points.length * 7,
        );
        matt(d, tint);
        d.tube(path, 0.0075, 4);
        matt(d, SUN);
        for (let k = 6; k < path.length - 3; k += 9) {
          const [p, q] = [path[k]!, path[k + 1]!];
          slab(d, p[0], 0, p[2], 0.05, 0.022, 0.09, Math.atan2(q[2] - p[2], q[0] - p[0]), {
            bevel: 0.006,
          });
        }
      }
    },
  };
}

/** Sails of the same foam below the ceiling, in waves. */
export function foamSails(
  x: number,
  z: number,
  height: number,
  half: number,
  tints: readonly Vec3[],
): Piece {
  return {
    x,
    z,
    large: true,
    draw(d) {
      tints.forEach((tint, k) => {
        const a = (k - (tints.length - 1) / 2) * 1.15;
        const phase = k * 1.7;
        const at = (i: number, j: number, p: Float64Array): void => {
          const t = i / 26;
          p[0] = a + (j / 4 - 0.5) * 0.78;
          p[2] = half - t * half * 2;
          p[1] = height - 0.34 + 0.085 * Math.sin(t * TAU * 1.5 + phase) + 0.05 * Math.cos(j * 1.2);
          p[3] = t * half * 2;
          p[4] = p[0]!;
        };
        const paint = (by: number) => (): void => void d.use('fabric', shade(tint, by), 0.1, 0.05);
        d.sheet(26, 4, 0.03, at, paint(0.8), paint(1.5), 'rim');
        iron(d);
        for (const b of [-0.7, 0.7]) {
          const y = height - 0.34 + 0.085 * Math.sin((0.5 - b / 2) * TAU * 1.5 + phase);
          rod(d, [a, y - 0.02, b * half], [a, height, b * half], 0.004, 4);
        }
      });
    },
  };
}

/** Where new foam comes from: trays on a rack, from the first caps to the finished panel. */
export function foamGarden(x: number, z: number, turn: number): Piece {
  const [deep, half, tall] = [0.42, 0.62, 1.5];
  return {
    x,
    z,
    turn,
    large: true,
    more: [{ x: deep / 2, z: 0, hx: deep / 2, hz: half, top: tall }],
    draw(d, rng) {
      wood(d, 0.6);
      for (const a of [0.02, deep - 0.02])
        for (const s of [-1, 1]) slab(d, a, 0, s * (half - 0.02), 0.02, tall, 0.02, 0, flat);
      for (const [k, y] of [0.22, 0.68, 1.14].entries()) {
        wood(d, 0.6);
        slab(d, deep / 2, y - 0.03, 0, deep / 2, y, half, 0, flat);
        for (const s of [-1, 1]) {
          matt(d, [0.82, 0.62, 0.34]);
          slab(d, deep / 2, y, s * 0.3, deep / 2 - 0.03, y + 0.06, 0.27, 0, { bevel: 0.006 });
          matt(d, [0.9, 0.85, 0.74]);
          slab(d, deep / 2, y + 0.06, s * 0.3, deep / 2 - 0.045, y + 0.085, 0.25, 0, {
            bevel: 0.01,
          });
          const count = [16, 9, 4][k]!;
          for (let i = 0; i < count; i++) {
            const size = rng.range(0.022, 0.05) * (1 + (2 - k) * 0.15);
            const [a, b] = [rng.range(0.09, deep - 0.08), s * 0.3 + rng.range(-0.2, 0.2)];
            const high = size * rng.range(1.2, 2.2);
            matt(d, CREAM);
            rod(d, [a, y + 0.08, b], [a + 0.01, y + 0.09 + high, b], size * 0.22, 5);
            glaze(
              d,
              shade(
                rng.pick([
                  [0.9, 0.66, 0.36],
                  [0.86, 0.5, 0.34],
                  [0.92, 0.84, 0.68],
                ] as const),
                rng.range(0.85, 1.1),
              ),
            );
            orb(d, a + 0.01, y + 0.085 + high, b, size, { tall: 0.55, sides: 9, rows: 4 });
          }
        }
      }
    },
  };
}

/** Shelf of tapes on which nothing can be heard: fields, attics, the canal at night. */
export function quietTapes(x: number, z: number, turn: number, half: number): Piece {
  const labels: readonly Vec3[] = [CREAM, [0.72, 0.82, 0.84], [0.84, 0.78, 0.9], [0.92, 0.82, 0.6]];
  return shelves(x, z, turn, {
    half,
    deep: 0.32,
    tall: 2.1,
    levels: [0.1, 0.5, 0.9, 1.3, 1.7],
    fill(d, rng, level, from, to) {
      const row = Math.round((level - 0.1) / 0.4);
      const open = (row * 3 + Math.round(from * 2)) % 5 === 1;
      let b = to - 0.012;
      const end = open ? from + 0.34 : from + 0.02;
      while (b - 0.032 > end) {
        const tone = rng.range(0.75, 1.12);
        matt(d, [0.4 * tone, 0.41 * tone, 0.45 * tone]);
        slab(d, 0.15, level, b - 0.016, 0.135, level + 0.285, 0.0152, 0, flat);
        matt(d, rng.pick(labels));
        const y = level + 0.13 + (rng.chance(0.2) ? 0.03 : 0);
        d.quad(
          [0.2856, y, b - 0.006],
          [0.2856, y, b - 0.026],
          [0.2856, y + 0.1, b - 0.026],
          [0.2856, y + 0.1, b - 0.006],
        );
        b -= 0.0335;
      }
      if (!open) return;
      // One reel looks out, for a very quiet evening.
      posed(d, [0.16, level + 0.138, from + 0.17], [0.985, 0.17, 0], [-0.17, 0.985, 0], (own) =>
        reel(own, 0, 0, 0, 0.135, rng.range(0.3, 1), rng.pick([TEAL, SUN, CORAL] as const)),
      );
    },
  });
}

/** Lamp that says that everybody has to be quiet now. It hangs on a wall behind x = 0. */
export const redLamp = (x: number, y: number, z: number, turn: number): Piece => ({
  x,
  y,
  z,
  turn,
  draw(d) {
    brass(d);
    slab(d, 0.02, -0.1, 0, 0.02, 0.1, 0.3, 0, { bevel: 0.008 });
    for (const s of [-1, 1]) slab(d, 0.075, -0.1, s * 0.285, 0.055, 0.1, 0.012, 0, flat);
    for (const v of [-0.092, 0.092]) slab(d, 0.075, v - 0.008, 0, 0.055, v + 0.008, 0.29, 0, flat);
    // Unlike other lamps, lines of light are dark as long as the city sleeps.
    d.use('lightline', [1, 0.09, 0.04], 0, 0.85);
    slab(d, 0.065, -0.084, 0, 0.05, 0.084, 0.272, 0, { bevel: 0.02 });
    // Two waves and a dot, which everybody understands
    d.use('lightline', [1, 0.86, 0.7], 0, 0.9);
    for (const s of [-1, 1])
      for (const r of [0.05, 0.085])
        d.tube(
          Array.from({ length: 7 }, (_, k): Vec3 => {
            const a = -0.8 + (k / 6) * 1.6;
            return [0.117, Math.sin(a) * r * 0.75, s * (0.03 + Math.cos(a) * r)];
          }),
          0.005,
          4,
        );
    orb(d, 0.115, 0, 0, 0.018, { sides: 8, rows: 5 });
  },
});

/** Bucket upside down, the best drum in this house, with two sticks on it. */
export const bucketDrum = (x: number, z: number, tint: Vec3): Piece => ({
  x,
  z,
  solid: { hx: 0.17, hz: 0.17, top: 0.42 },
  draw(d) {
    glaze(d, tint);
    turned(
      d,
      0,
      0,
      0,
      [
        [0.2, 0],
        [0.205, 0.012],
        [0.19, 0.024],
        [0.176, 0.2],
        [0.18, 0.21],
        [0.174, 0.22],
        [0.155, 0.38],
        [0.15, 0.392],
        [0, 0.394],
      ],
      22,
    );
    chrome(d);
    d.tube(
      Array.from({ length: 13 }, (_, k): Vec3 => [
        0.2 + Math.sin((k / 12) * Math.PI) * 0.05,
        0.05 - Math.sin((k / 12) * Math.PI) * 0.035,
        Math.cos((k / 12) * Math.PI) * 0.19,
      ]),
      0.005,
      5,
    );
    // Where it has been hit the most
    matt(d, shade(tint, 1.8));
    turned(
      d,
      0.03,
      0.3945,
      0.02,
      [
        [0.06, 0],
        [0, 0.0005],
      ],
      12,
    );
    wood(d, 0.3);
    for (const s of [-1, 1]) {
      rod(d, [-0.18, 0.405, s * 0.05 - 0.02], [0.2, 0.405, s * 0.03 + 0.05], 0.0085, 6);
      orb(d, 0.2, 0.406, s * 0.03 + 0.05, 0.013, { sides: 7, rows: 4 });
    }
  },
});

/** Amplifier of a guitar without power, so it serves as a table. It looks along x. */
export const silentAmp = (x: number, z: number, turn: number, tint: Vec3): Piece => ({
  x,
  z,
  turn,
  solid: { hx: 0.17, hz: 0.31, top: 0.56 },
  draw(d) {
    matt(d, tint);
    slab(d, 0, 0.02, 0, 0.17, 0.56, 0.31, 0, { bevel: 0.015 });
    d.use('fabric', [0.66, 0.56, 0.4], 0.1, 0.3);
    slab(d, 0.17, 0.06, 0, 0.006, 0.42, 0.27, 0, flat);
    matt(d, shade(tint, 0.4));
    slab(d, 0.17, 0.45, 0, 0.006, 0.53, 0.27, 0, flat);
    for (let k = 0; k < 6; k++) {
      matt(d, k === 5 ? CORAL : CREAM);
      onWallRound(
        d,
        0.176,
        0.49,
        0.21 - k * 0.08,
        [
          [0.018, 0],
          [0.015, 0.018],
          [0, 0.019],
        ],
        9,
      );
    }
    // Its plug lies beside it.
    matt(d, DARK);
    d.tube(
      curve(
        [
          [-0.1, 0.1, -0.31],
          [-0.1, 0.02, -0.4],
          [0.05, 0.012, -0.46],
          [0.2, 0.012, -0.38],
          [0.3, 0.014, -0.44],
        ],
        12,
      ),
      0.007,
      5,
    );
    rod(d, [0.3, 0.018, -0.44], [0.36, 0.018, -0.46], 0.018, 8);
    chrome(d);
    for (const s of [-0.007, 0.007])
      rod(d, [0.36, 0.018, -0.46 + s], [0.385, 0.018, -0.468 + s], 0.0025, 4);
  },
});

/** The first tram of the morning, with a microphone that leans over the platform. Along z. */
export function firstTram(d: Draft): void {
  // Platform and rails
  matt(d, [0.6, 0.58, 0.56]);
  slab(d, 0.13, 0, 0, 0.09, 0.045, 0.52, 0, { bevel: 0.006 });
  matt(d, SUN);
  d.quad(
    [0.05, 0.0455, 0.51],
    [0.065, 0.0455, 0.51],
    [0.065, 0.0455, -0.51],
    [0.05, 0.0455, -0.51],
  );
  matt(d, [0.34, 0.3, 0.28]);
  slab(d, -0.06, 0, 0, 0.09, 0.012, 0.52, 0, flat);
  chrome(d);
  for (const a of [-0.1, -0.02]) slab(d, a, 0.012, 0, 0.004, 0.02, 0.52, 0, flat);
  // The tram
  const o = d.at(-0.06, 0.02, -0.02, 0);
  for (const b of [-0.27, -0.17, 0.17, 0.27])
    for (const s of [-1, 1]) {
      matt(o, DARK);
      rod(o, [s * 0.036, 0.022, b], [s * 0.046, 0.022, b], 0.022, 10);
    }
  glaze(o, [0.86, 0.24, 0.12]);
  slab(o, 0, 0.026, 0, 0.062, 0.1, 0.36, 0, { bevel: 0.014 });
  glaze(o, CREAM);
  slab(o, 0, 0.1, 0, 0.06, 0.2, 0.355, 0, { bevel: 0.014 });
  matt(o, [0.1, 0.18, 0.24]);
  for (let k = 0; k < 7; k++)
    for (const s of [-1, 1])
      slab(o, s * 0.06, 0.112, -0.27 + k * 0.09, 0.0015, 0.17, 0.035, 0, flat);
  for (const s of [-1, 1]) slab(o, 0, 0.112, s * 0.355, 0.042, 0.172, 0.0015, 0, flat);
  matt(o, [0.3, 0.32, 0.36]);
  slab(o, 0, 0.2, 0, 0.045, 0.212, 0.3, 0, { bevel: 0.004 });
  brass(o);
  rod(o, [0, 0.212, 0.02], [0, 0.29, -0.14], 0.0035, 4);
  d.use('emissive', [1, 0.86, 0.6], 0, 0.6);
  for (const s of [-1, 1]) orb(o, s * 0.03, 0.06, 0.361, 0.009, { sides: 6, rows: 4 });
  // Who waits here has ears of wire.
  chrome(d);
  turned(
    d,
    0.17,
    0.045,
    0.3,
    [
      [0.045, 0],
      [0.043, 0.01],
      [0.008, 0.016],
    ],
    12,
  );
  d.tube(
    curve(
      [
        [0.17, 0.05, 0.3],
        [0.17, 0.3, 0.3],
        [0.14, 0.37, 0.28],
        [0.08, 0.36, 0.24],
      ],
      10,
    ),
    0.0055,
    5,
  );
  posed(d, [0.09, 0.365, 0.246], [0.45, 0.89, 0], [-0.89, -0.45, 0], (own) =>
    capsule(own, [1, 0.8, 0.5], 0.9),
  );
}

/** Picture of the tram that is the jingle. */
export const tramPicture = (
  x: number,
  y: number,
  z: number,
  turn: number,
  wide: number,
): Piece => ({
  x,
  y,
  z,
  turn,
  draw(d) {
    matt(d, SUN);
    slab(d, 0.012, -wide * 0.44, 0, 0.012, wide * 0.44, wide * 0.56, 0, { bevel: 0.004 });
    drawn(d, hanging(0.0245, 0, 0), 'tram', wide);
  },
});

/** Table for cutting tape: two reels, a block with a blade, and headphones. It lies along x. */
export function cutting(d: Draft): void {
  for (const s of [-1, 1]) {
    matt(d, DARK);
    turned(
      d,
      s * 0.3,
      0,
      -0.06,
      [
        [0.05, 0],
        [0.05, 0.03],
      ],
      12,
    );
    posed(d, [s * 0.3, 0.03, -0.06], [0, 1, 0], [-1, 0, 0], (own) =>
      reel(own, 0, 0, 0, 0.15, s > 0 ? 0.8 : 0.35, SUN),
    );
  }
  chrome(d);
  slab(d, 0, 0, 0.16, 0.16, 0.022, 0.028, 0, { bevel: 0.004 });
  matt(d, [0.2, 0.105, 0.06]);
  d.tube(
    [
      [-0.2, 0.05, 0.02],
      [-0.15, 0.026, 0.16],
      [0.15, 0.026, 0.16],
      [0.2, 0.05, 0.02],
    ],
    0.0045,
    4,
  );
  matt(d, CORAL);
  rod(d, [0.04, 0.03, 0.2], [0.14, 0.012, 0.28], 0.008, 6);
  // Pieces that nobody needs any more
  matt(d, [0.2, 0.105, 0.06]);
  for (let k = 0; k < 4; k++)
    d.tube(
      hoop(-0.5 + k * 0.03, 0.03, 0.2 - k * 0.03, 0.028 + k * 0.004, 9, [1, 0, 0.3], [0, 1, 0]),
      0.003,
      3,
    );
  headphones(d.at(0.62, 0, 0.12, 2), TEAL);
}

/** Moon of paper that shines for those who can't sleep. It hangs on a wall behind x = 0. */
export const moonLamp = (x: number, y: number, z: number, turn: number, r: number): Piece => ({
  x,
  y,
  z,
  turn,
  glow: { x: 0.45, y: -0.1, power: 1.5 },
  draw(d) {
    d.use('emissive', [1, 0.84, 0.54], 0, 0.3);
    const n = 20;
    const outer = (k: number): Vec2 => {
      const a = 1.0 + (k / n) * (TAU - 2.0);
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    const inner = (k: number): Vec2 => {
      // Same ends as the outer line
      const [px, py] = [Math.cos(1) * r, Math.sin(1) * r];
      const q = Math.hypot(px - r * 0.42, py);
      const from = Math.atan2(py, px - r * 0.42);
      const a = from + (k / n) * (TAU - from * 2);
      return [r * 0.42 + Math.cos(a) * q, Math.sin(a) * q];
    };
    for (let k = 0; k < n; k++) {
      const [a, b, c, e] = [outer(k), outer(k + 1), inner(k + 1), inner(k)];
      const at = ([u, v]: Vec2, out: number): Vec3 => [out, v, -u];
      d.quad(at(b, 0.05), at(c, 0.05), at(e, 0.05), at(a, 0.05));
      d.quad(at(a, 0.05), at(a, 0), at(b, 0), at(b, 0.05));
      d.quad(at(c, 0.05), at(c, 0), at(e, 0), at(e, 0.05));
    }
  },
});

/** Shawl that hangs over the back of a chair. The seat of the chair looks along x. */
export const shawl = (x: number, z: number, turn: number, tint: Vec3): Piece => ({
  x,
  z,
  turn,
  draw(d) {
    const line: readonly Vec2[] = [
      [-0.16, 0.5],
      [-0.165, 0.92],
      [-0.2, 0.945],
      [-0.235, 0.92],
      [-0.26, 0.45],
    ];
    line.slice(0, -1).forEach(([a, y], k) => {
      const [b, v] = line[k + 1]!;
      for (let i = 0; i < 6; i++) {
        cloth(d, i % 2 ? tint : shade(tint, 1.7), false);
        const [from, to] = [0.23 - i * 0.077, 0.23 - (i + 1) * 0.077];
        d.quad([a, y, from], [a, y, to], [b, v, to], [b, v, from]);
        d.quad([b, v, from], [b, v, to], [a, y, to], [a, y, from]);
      }
    });
    matt(d, tint);
    for (let i = 0; i < 12; i++)
      plank(
        d,
        [-0.26, 0.45, 0.22 - i * 0.04],
        [-0.262, 0.38, 0.22 - i * 0.04],
        0.008,
        0.004,
        [1, 0, 0],
        flat,
      );
  },
});
