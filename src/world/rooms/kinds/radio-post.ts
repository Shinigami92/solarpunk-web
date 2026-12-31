import { orb, slab, strokes } from '../../street/craft.ts';
import { sack } from '../../street/goods.ts';
import { brass, wood } from '../../street/kinds.ts';
import { hoop, pole, TAU } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Piece } from '../room.ts';
import { drawn } from './home-drawings.ts';
import type { Motif } from './home-motifs.ts';
import { CORAL, CREAM, flat, matt, onWallRound, SKY, SUN, TEAL } from './home-things.ts';
import { ellipse, inkOn, type Ink } from './print-paper.ts';
import { envelope } from './school-letters.ts';
import { hanging, INK, scribble, sheet } from './study-paper.ts';
import { bow2, starOf } from './theatre-flat.ts';
import { onWall } from './workshop-things.ts';

/** What comes back when a voice goes out: letters, cards about lost things, and the weather. */

/** Wall of cork with the letters of those who listen. */
export function letterWall(
  x: number,
  y: number,
  z: number,
  turn: number,
  half: number,
  high: number,
): Piece {
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d, rng) {
      matt(d, [0.56, 0.38, 0.22]);
      slab(d, 0.012, -high / 2, 0, 0.012, high / 2, half, 0, flat);
      wood(d, 0.2);
      for (const s of [-1, 1]) {
        slab(
          d,
          0.018,
          s * (high / 2) - 0.02,
          0,
          0.018,
          s * (high / 2) + 0.02,
          half + 0.02,
          0,
          flat,
        );
        slab(d, 0.018, -high / 2, s * half, 0.018, high / 2, 0.02, 0, flat);
      }
      const papers: readonly Vec3[] = [
        CREAM,
        [0.92, 0.78, 0.58],
        [0.72, 0.82, 0.84],
        [0.94, 0.88, 0.66],
        [0.86, 0.68, 0.62],
      ];
      const motifs: readonly Motif[] = [
        'flowers',
        'boat',
        'cat',
        'rainbow',
        'tram',
        'house',
        'duck',
      ];
      const [columns, rows] = [Math.floor((half * 2) / 0.24), Math.floor(high / 0.2)];
      for (let r = 0; r < rows; r++)
        for (let k = 0; k < columns; k++) {
          const n = r * columns + k;
          if (n % 13 === 7) continue;
          const b = half - ((k + 0.5) / columns) * half * 2 + rng.range(-0.025, 0.025);
          const v = -high / 2 + ((r + 0.5) / rows) * high + rng.range(-0.02, 0.02);
          const board = hanging(0.0252 + (n % 3) * 0.0016, v, b, rng.range(-0.16, 0.16));
          const tint = rng.pick(papers);
          if (n % 5 === 2) drawn(d, board, rng.pick(motifs), 0.2, tint);
          else if (n % 5 === 4) {
            sheet(d, board, 0.15, 0.19, tint);
            matt(d, INK);
            for (let line = 0; line < 5; line++)
              strokes(
                d,
                { ...board, o: [board.o[0] + 0.0012, board.o[1], board.o[2]] },
                scribble(rng, -0.06, 0.05 - line * 0.027, 0.115, 0.012),
                0.001,
              );
          } else envelope(d, board, rng, tint, rng.range(1.15, 1.45));
          matt(d, [CORAL, SUN, TEAL][n % 3]!);
          orb(d, 0.034, v + 0.062, b, 0.007, { sides: 5, rows: 3 });
        }
    },
  };
}

/** Sack with post. A few letters look out of it. */
export const postSack = (x: number, z: number, r: number, tall: number): Piece => ({
  x,
  z,
  solid: { hx: r * 0.85, hz: r * 0.85, top: tall },
  draw(d, rng) {
    sack(d, rng, 0, 0, 0, r, tall, CREAM);
    for (let k = 0; k < 9; k++) {
      const a = k * 2.4;
      const q = r * 0.62 * Math.sqrt((k + 0.4) / 9);
      const tint = rng.pick([
        CREAM,
        [0.92, 0.78, 0.58],
        [0.72, 0.82, 0.84],
        [0.86, 0.68, 0.62],
      ] as const);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const lean = rng.range(0.1, 0.5);
      const o: Vec3 = [c * q, tall + 0.035, s * q];
      const up: Vec3 = [c * Math.sin(lean), Math.cos(lean), s * Math.sin(lean)];
      const right: Vec3 = [-s, 0, c];
      envelope(d, { o, right, up }, rng, tint, 1.2);
      envelope(d, { o, right: [s, 0, -c], up }, rng, tint, 1.2);
    }
  },
});

const NOTES: readonly Motif[] = ['cat', 'kite', 'boat', 'house', 'beetle', 'duck'];

/** Slate with cards: who is looking for what. By seven they have found it. */
export function searchBoard(x: number, y: number, z: number, turn: number): Piece {
  const [half, high] = [0.62, 1.3];
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d, rng) {
      wood(d, 0.4);
      slab(d, 0.014, -high / 2, 0, 0.014, high / 2, half, 0, { bevel: 0.006 });
      matt(d, [0.06, 0.13, 0.12]);
      d.quad(
        [0.0285, -high / 2 + 0.05, half - 0.05],
        [0.0285, -high / 2 + 0.05, -half + 0.05],
        [0.0285, high / 2 - 0.05, -half + 0.05],
        [0.0285, high / 2 - 0.05, half - 0.05],
      );
      const p = inkOn(d, onWall(0.0288, 0, 0));
      // Six o'clock
      p.line(CREAM, bow2(-0.4, 0.46, 0.085, 0, TAU, 20), 0.006);
      p.line(
        CREAM,
        [
          [-0.4, 0.525],
          [-0.4, 0.4],
        ],
        0.006,
      );
      p.line(
        CORAL,
        [
          [-0.24, 0.42],
          [0.46, 0.43],
        ],
        0.007,
      );
      p.together(() => {
        for (const line of scribble(rng, -0.22, 0.47, 0.6, 0.075)) p.line(CREAM, line, 0.005);
      });
      NOTES.forEach((motif, k) => {
        const b = 0.34 - (k % 3) * 0.34;
        const v = 0.16 - Math.floor(k / 3) * 0.42;
        const board = hanging(0.031, v, b, rng.range(-0.08, 0.08));
        drawn(d, board, motif, 0.27, [CREAM, [0.94, 0.84, 0.6] as Vec3][k % 2]);
        matt(d, k % 4 === 1 ? CORAL : SUN);
        orb(d, 0.038, v + 0.09, b, 0.009, { sides: 6, rows: 3 });
        if (k % 4 !== 1) return;
        // Found!
        p.line(
          [0.86, 0.2, 0.1],
          [
            [-b - 0.1, v - 0.01],
            [-b - 0.03, v - 0.09],
            [-b + 0.12, v + 0.1],
          ],
          0.011,
        );
      });
    },
  };
}

/** Round dial with the weather. The hand is turned after each call from the wetlands. */
export function weatherDial(x: number, y: number, z: number, turn: number, r: number): Piece {
  return {
    x,
    y,
    z,
    turn,
    large: true,
    draw(d) {
      wood(d, 0.15);
      onWallRound(
        d,
        0,
        0,
        0,
        [
          [r, 0],
          [r, 0.035],
          [r * 0.93, 0.045],
          [r * 0.9, 0.03],
        ],
        32,
      );
      const p = inkOn(d, onWall(0.03, 0, 0), r * 0.91, 0.0009);
      const fields: readonly Vec3[] = [
        [0.34, 0.66, 0.84],
        [0.62, 0.78, 0.84],
        [0.42, 0.52, 0.6],
        [0.2, 0.28, 0.42],
        [0.78, 0.8, 0.76],
        [0.94, 0.74, 0.44],
      ];
      fields.forEach((tint, k) =>
        p.area(tint, [[0, 0], ...bow2(0, 0, 1, (k / 6) * TAU, ((k + 1) / 6) * TAU, 6)]),
      );
      const spot = (k: number): Vec2 => [
        Math.cos(((k + 0.5) / 6) * TAU) * 0.66,
        Math.sin(((k + 0.5) / 6) * TAU) * 0.66,
      ];
      const cloud = (q: Ink, [u, v]: Vec2, tint: Vec3): void =>
        q.together(() => {
          q.area(tint, ellipse(u - 0.08, v, 0.08, 0.065, 0, 10));
          q.area(tint, ellipse(u + 0.02, v + 0.035, 0.1, 0.09, 0, 12));
          q.area(tint, ellipse(u + 0.11, v, 0.075, 0.06, 0, 10));
        });
      p.area(SUN, starOf(...spot(0), 0.2, 0, 10));
      p.area([0.98, 0.84, 0.4], ellipse(...spot(0), 0.09, 0.09));
      p.area(SUN, ellipse(spot(1)[0] + 0.07, spot(1)[1] + 0.07, 0.1, 0.1));
      cloud(p, spot(1), CREAM);
      cloud(p, spot(2), [0.86, 0.88, 0.88]);
      cloud(p, [spot(3)[0], spot(3)[1] + 0.05], [0.62, 0.68, 0.74]);
      p.together(() => {
        for (const o of [-0.1, 0, 0.1])
          p.line(
            SKY,
            [
              [spot(3)[0] + o, spot(3)[1] - 0.05],
              [spot(3)[0] + o - 0.035, spot(3)[1] - 0.17],
            ],
            0.012,
          );
        for (const o of [-0.07, 0, 0.07])
          p.line(
            SKY,
            [
              [spot(4)[0] - 0.13, spot(4)[1] + o],
              [spot(4)[0] + 0.02, spot(4)[1] + o + 0.03],
              [spot(4)[0] + 0.14, spot(4)[1] + o],
            ],
            0.013,
          );
      });
      p.area(CREAM, bow2(...spot(5), 0.12, 0.6, 3.9, 10));
      brass(d);
      pole(d, hoop(0.034, 0, 0, r * 0.915, 32, [0, 0, -1], [0, 1, 0]), 0.008, 5, [1, 0, 0]);
      const a = (0.42 / 6) * TAU;
      const at = (q: number, w: number): Vec3 => [
        0.046,
        Math.sin(a) * q + Math.cos(a) * w,
        -Math.cos(a) * q + Math.sin(a) * w,
      ];
      d.quad(at(-r * 0.2, -0.012), at(r * 0.5, -0.007), at(r * 0.5, 0.007), at(-r * 0.2, 0.012));
      d.quad(at(r * 0.5, -0.03), at(r * 0.7, 0), at(r * 0.7, 0), at(r * 0.5, 0.03));
      orb(d, 0.046, 0, 0, 0.022, { sides: 9, rows: 5 });
    },
  };
}
