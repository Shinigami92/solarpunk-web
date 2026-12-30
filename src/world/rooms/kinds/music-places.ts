import type { Random } from '../../random.ts';
import { orb, plank, rod, slab } from '../../street/craft.ts';
import { brass, wood } from '../../street/kinds.ts';
import { TAU, lathe } from '../../street/shapes.ts';
import { ACCENTS, chair } from '../../street/small.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import { shelves, writing } from '../furniture.ts';
import type { Piece } from '../room.ts';
import { VARNISH, archway } from './music-craft.ts';
import { harp, piano, pianoStool } from './music-piano.ts';
import { guitar, lute } from './music-plucked.ts';
import { bow, celloCase, viol } from './music-strings.ts';
import {
  chimes,
  conga,
  djembe,
  flutes,
  handBells,
  hangDrum,
  instrumentStand,
  metronome,
  noteStand,
  sheets,
  tambourine,
  xylophone,
} from './music-things.ts';
import { CREAM, UP, cut, onWall, posed, round, shift, strip } from './workshop-things.ts';

/** Where music is played and learned, and the wall of instruments that everybody sees first. */

const X: Vec3 = [1, 0, 0];
const flat = { bevel: 0 };

/** Finished instruments in front of an arch, from the smallest violin to the cello in its middle. */
export function family(x: number, z: number, tint: Vec3, line: Vec3): Piece {
  const [half, low, spring, top] = [1.86, 0.92, 1.66, 2.78];
  return {
    x,
    z,
    large: true,
    draw(d, rng) {
      const board = onWall(0, 0, 0);
      wood(d, 0.5);
      cut(d, board, archway(half + 0.05, low - 0.05, spring, top + 0.05), 0.02);
      d.use('plaster', line, 0.05, 0.4);
      cut(d, board, archway(half, low, spring, top), 0.022);
      d.use('plaster', tint, 0.08, 0.4);
      cut(d, board, archway(half - 0.03, low + 0.03, spring, top - 0.03), 0.0235);
      // Rays of the sun behind the cello
      d.use('plaster', tint.map((v) => v * 1.55) as unknown as Vec3, 0.08, 0.4);
      for (let k = 0; k < 11; k++) {
        const a = ((k + 0.5) / 11) * Math.PI;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        // As far as the arch reaches in this direction
        const reach = 0.93 / Math.hypot(c / (half - 0.05), s / (top - 1.32));
        const spot = (r: number, o: number): Vec2 => [c * r - s * o, 1.27 + s * r + c * o];
        cut(
          d,
          board,
          [spot(0.3, -0.03), spot(reach, -0.085), spot(reach, 0.085), spot(0.3, 0.03)],
          0.0245,
        );
      }
      const put = (b: number, y: number, size: number, draw: (own: Draft) => void): void =>
        posed(d, [0.032, y, b], X, UP, draw, size);
      const shift6 = rng.int(0, 5);
      const tone = (k: number): Vec3 => VARNISH[(k * 2 + shift6) % 6]!;
      put(0, 1.21, 0.72, (own) => viol(own, { tint: VARNISH[2]!, cello: true, fine: true }));
      const left = rng.chance(0.5) ? 1 : -1;
      put(left * 0.46, 1.31, 0.47, (own) =>
        guitar(own, { top: [0.74, 0.42, 0.14], sides: [0.28, 0.1, 0.045], strings: 6 }),
      );
      put(-left * 0.44, 1.35, 0.45, (own) =>
        lute(own, { top: [0.72, 0.44, 0.18], sides: [0.34, 0.13, 0.05], strings: 8 }),
      );
      for (const s of [-1, 1]) {
        const o = s > 0 ? 0 : 1;
        put(s * 0.83, 1.4, 0.42, (own) => viol(own, { tint: tone(o) }));
        put(s * 1.12, 1.4, 0.356, (own) => viol(own, { tint: tone(o + 2) }));
        put(s * 1.38, 1.38, 0.3, (own) => viol(own, { tint: tone(o + 1) }));
        put(s * 1.6, 1.36, 0.24, (own) => viol(own, { tint: tone(o + 3) }));
        // Bows lie on pegs below them.
        for (const [k, y] of [1.08, 1.19].entries()) {
          posed(d, [0.045, y, s * 0.62], X, [0, 0, s], (own) => bow(own, 0.74 - k * 0.05));
          brass(d);
          for (const b of [0.75, 1.18])
            rod(d, [0.02, y - 0.008, s * b], [0.075, y - 0.004, s * b], 0.005, 5);
        }
        tambourine(d, 1.14, s * 1.6, 0.115, s > 0 ? ACCENTS[1]! : ACCENTS[0]!);
      }
      brass(d);
      for (const [b, y] of [
        [0, 2.36],
        [0.83, 2.03],
        [-0.83, 2.03],
        [1.12, 1.94],
        [-1.12, 1.94],
      ] as const)
        for (const s of [-1, 1])
          rod(d, [0.02, y, b + s * 0.024], [0.1, y + 0.01, b + s * 0.024], 0.0055, 5);
    },
  };
}

/** Low cupboard with sliding doors, and small instruments that everybody may try. */
export function sideboard(x: number, z: number, half: number, tint: Vec3): Piece {
  const y = 0.74;
  return {
    x,
    z,
    large: true,
    solid: { hx: 0.23, hz: half, top: y },
    draw(d, rng) {
      wood(d, 0.4);
      slab(d, 0, y - 0.03, 0, 0.23, y, half, 0, { bevel: 0.008 });
      slab(d, 0, 0.12, 0, 0.21, 0.15, half - 0.02, 0, flat);
      for (const s of [-1, 1]) slab(d, 0, 0.12, s * (half - 0.03), 0.21, y - 0.03, 0.016, 0, flat);
      for (const a of [-0.16, 0.16])
        for (const s of [-1, 0, 1])
          rod(d, [a, 0, s * (half - 0.14)], [a, 0.125, s * (half - 0.14)], 0.017, 6);
      const doors = 4;
      const wide = ((half - 0.05) * 2) / doors;
      for (let k = 0; k < doors; k++) {
        const b = -half + 0.05 + wide * (k + 0.5);
        const front = 0.185 + (k % 2) * 0.016;
        d.use('plaster', k % 3 ? tint : CREAM, 0.05, 0.4);
        slab(d, front, 0.155, b, 0.007, y - 0.035, wide / 2 + 0.01, 0, flat);
        brass(d);
        cut(
          d,
          onWall(front + 0.007, 0.44, b + (k % 2 ? 1 : -1) * (wide / 2 - 0.06)),
          round(0, 0, 0.022, 12),
          0.003,
        );
      }
      flutes(d, rng, -0.04, y, half - 0.18, ACCENTS[0]!);
      handBells(d, 0.02, y, half - 0.42, 6);
      metronome(d, -0.02, y, 0.18, 0.2);
      sheets(d, [0.02, y + 0.004, -0.14], 0.3, 0.17);
      wood(d, 0.2);
      plank(d, [-0.05, y + 0.14, -0.32], [-0.05, y + 0.14, 0.04], 0.24, 0.01, [1, 0.3, 0], flat);
      slab(d, 0.05, y, -0.14, 0.012, y + 0.014, 0.19, 0, flat);
      xylophone(d, 0.03, y, -half + 0.6, 0, 1);
      d.use('ceramic', ACCENTS[4]!, 0.05, 0.3);
      // Two shakers in the shape of eggs
      for (const b of [0, 0.06])
        orb(d, 0.1, y + 0.022, -half + 0.14 + b, 0.022, { sides: 8, rows: 6, tall: 1.05 });
    },
  };
}

export function pianoAt(x: number, z: number, turn: number, tint: Vec3): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.33, hz: 0.76, top: 1.27 },
    draw: (d) => piano(d.at(-0.33, 0, 0, 0), tint),
  };
}

export const pianoSeat = (x: number, z: number, tint: Vec3): Piece => ({
  x,
  z,
  solid: { hx: 0.16, hz: 0.16, top: 0.46, walkable: true },
  draw: (d) => pianoStool(d, tint),
});

/** Sound of one note as a wave of wooden slats. It also keeps the echo out of the room. */
export function waveWall(x: number, z: number, turn: number, half: number, y = 1.72): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d, rng) {
      const count = Math.round((half * 2) / 0.074);
      const phase = rng.range(0, 3);
      wood(d, 0.9);
      for (const h of [-0.12, 0.12])
        slab(d, 0.012, y + h - 0.012, 0, 0.012, y + h + 0.012, half, 0, flat);
      for (let k = 0; k < count; k++) {
        const u = (k + 0.5) / count;
        const swell = Math.sin(u * Math.PI) ** 0.7;
        const beat =
          Math.abs(Math.sin(u * 9.5 + phase)) * 0.7 + 0.3 * Math.abs(Math.sin(u * 23 + phase));
        const tall = 0.16 + 0.5 * swell * beat;
        const deep = 0.022 + 0.03 * beat;
        if (k % 9 === 4) d.use('plaster', ACCENTS[Math.floor(k / 9) % 4]!, 0.08, 0.4);
        else
          d.use(
            'beam',
            [1.2 - 0.35 * beat, 0.92 - 0.32 * beat, 0.66 - 0.27 * beat],
            0.12,
            (k * 0.37) % 1,
          );
        slab(d, 0.024 + deep, y - tall, half - u * half * 2, deep, y + tall, 0.024, 0, flat);
      }
    },
  };
}

/** Octagon of boards for small concerts. */
export function stage(x: number, z: number, r: number, tint: Vec3): Piece {
  const half = r * 0.414;
  const high = 0.16;
  return {
    x,
    z,
    large: true,
    more: [0, 1, 2, 3].map((k) => ({
      x: 0,
      z: 0,
      turn: (k * Math.PI) / 4,
      hx: r,
      hz: half,
      top: high,
      walkable: true,
    })),
    draw(d) {
      const corner = r / Math.cos(TAU / 16);
      const ring = (q: number): Vec2[] =>
        Array.from({ length: 8 }, (_, k): Vec2 => {
          const a = ((k + 0.5) / 8) * TAU;
          return [Math.cos(a) * q, Math.sin(a) * q];
        });
      // Looking down, x points to the right and -z up.
      const top = { o: [0, 0, 0] as Vec3, right: X, up: [0, 0, -1] as Vec3 };
      d.use('plaster', tint, 0.1, 0.4);
      cut(d, top, ring(corner - 0.02), high - 0.03);
      wood(d, 0.35);
      cut(d, shift(top, 0, 0, high - 0.03), ring(corner), 0.03, { bevel: 0.008 });
      d.use('beam', [0.62, 0.42, 0.3], 0.12, 0.2);
      cut(d, shift(top, 0, 0, high), ring(corner - 0.16), 0.0012);
      wood(d, 0.8);
      cut(d, shift(top, 0, 0, high), ring(corner - 0.21), 0.0024);
    },
  };
}

/** Cello on its stand. It looks along x. */
export const celloStand = (x: number, z: number, turn: number, y: number, tint: Vec3): Piece => ({
  x,
  z,
  y,
  turn,
  large: true,
  solid: { hx: 0.24, hz: 0.25, top: 1.3 },
  draw(d) {
    instrumentStand(d, tint, 0.62);
    posed(
      d,
      [0.02, 0.16, 0],
      [0.978, 0.208, 0],
      [-0.208, 0.978, 0],
      (own) => viol(own, { tint: VARNISH[2]!, cello: true, back: true, fine: true }),
      0.755,
    );
    posed(d, [0.2, 0.36, -0.25], [0.978, 0.208, 0], [-0.208, 0.978, 0], (own) => bow(own, 0.71));
  },
});

export const guitarStand = (x: number, z: number, turn: number, tint: Vec3): Piece => ({
  x,
  z,
  turn,
  solid: { hx: 0.23, hz: 0.23, top: 1.05 },
  draw(d) {
    instrumentStand(d, tint, 0.5);
    posed(
      d,
      [0.06, 0.14, 0],
      [0.978, 0.208, 0],
      [-0.208, 0.978, 0],
      (own) =>
        guitar(own, {
          top: tint,
          sides: tint.map((v) => v * 0.55) as unknown as Vec3,
          strings: 6,
          back: true,
        }),
      0.48,
    );
  },
});

export const harpAt = (x: number, z: number, turn: number, y: number, tint: Vec3): Piece => ({
  x,
  z,
  y,
  turn,
  large: true,
  solid: { hx: 0.42, hz: 0.18, top: 1.55 },
  draw: (d) => harp(d, tint),
});

export const seat = (
  x: number,
  z: number,
  turn: number,
  tint: Vec3,
  cushion?: Vec3,
  y = 0,
): Piece => ({
  x,
  z,
  y,
  turn,
  solid: { hx: 0.2, hz: 0.2, top: 0.46, walkable: true },
  draw: (d) => chair(d, 0, 0, tint, cushion),
});

/** Stand for notes in front of somebody who looks along x. */
export const notes = (x: number, z: number, turn: number, tint: Vec3, y = 0): Piece => ({
  x,
  z,
  y,
  turn,
  solid: { hx: 0.12, hz: 0.12, top: 1.1 },
  draw: (d) => noteStand(d, tint, 0.98),
});

/** Drums of all sizes, which stand together in a corner. */
export function drums(x: number, z: number, turn: number, tints: readonly Vec3[]): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    more: [
      { x: 0, z: 0.3, hx: 0.17, hz: 0.17, top: 0.72 },
      { x: 0.05, z: -0.12, hx: 0.17, hz: 0.17, top: 0.72 },
      { x: 0.46, z: 0.26, hx: 0.17, hz: 0.17, top: 0.62 },
      { x: 0.5, z: -0.2, hx: 0.14, hz: 0.14, top: 0.45 },
    ],
    draw(d) {
      conga(d, 0, 0.3, tints[0]!);
      conga(d, 0.05, -0.12, tints[1]!);
      djembe(d, 0.46, 0.26, 1, tints[2]!);
      djembe(d, 0.5, -0.2, 0.74, tints[3]!);
    },
  };
}

export const hang = (x: number, z: number): Piece => ({
  x,
  z,
  solid: { hx: 0.24, hz: 0.24, top: 0.78 },
  draw: (d) => hangDrum(d, 0, 0, 0.66),
});

export const chimesAt = (x: number, z: number, turn: number, tint: Vec3): Piece => ({
  x,
  z,
  turn,
  large: true,
  solid: { hx: 0.2, hz: 0.56, top: 1.7 },
  draw: (d) => chimes(d, tint),
});

/** Cases of cellos that lean in a corner. The wall is behind x = 0. */
export function cases(x: number, z: number, turn: number, tints: readonly Vec3[]): Piece {
  return {
    x,
    z,
    turn,
    more: [{ x: 0.17, z: 0, hx: 0.17, hz: 0.25 * tints.length, top: 1.3 }],
    draw(d) {
      for (const [k, tint] of tints.entries()) {
        const b = (tints.length - 1) * 0.25 - k * 0.5;
        posed(
          d,
          [0.16, 0, b],
          [0.995, 0.0995, 0],
          [-0.0995, 0.995, 0],
          (own) => celloCase(own, tint),
          1.34,
        );
      }
    },
  };
}

/** Folders and books with notes, and a few boxes. */
export const sheetShelves = (x: number, z: number, turn: number, half: number): Piece =>
  shelves(x, z, turn, {
    half,
    deep: 0.34,
    tall: 1.95,
    levels: [0.06, 0.44, 0.82, 1.2, 1.58],
    fill(d, rng, level, from, to) {
      if (rng.chance(0.24)) {
        // Loose sheets lie flat in piles.
        const count = rng.int(2, 3);
        for (let k = 0; k < count; k++) {
          const b = from + ((k + 0.5) / count) * (to - from);
          const tall = rng.range(0.03, 0.14);
          d.use('plaster', CREAM, 0.05, 0.4);
          slab(d, 0.17, level, b, 0.12, level + tall, 0.1, rng.range(-0.06, 0.06), flat);
          d.use('ceramic', rng.pick(ACCENTS), 0.1, 0.3);
          slab(
            d,
            0.17,
            level + tall,
            b,
            0.122,
            level + tall + 0.006,
            0.102,
            rng.range(-0.1, 0.1),
            flat,
          );
        }
        return;
      }
      let b = from + 0.004;
      while (b < to - 0.03) {
        // Folders of one work share a colour.
        const tint = rng.pick(ACCENTS);
        const tone = rng.range(0.55, 1.1);
        const many = rng.int(2, 6);
        const tall = rng.range(0.27, 0.32);
        for (let k = 0; k < many && b < to - 0.03; k++) {
          const w = rng.range(0.008, 0.02);
          d.use(
            'ceramic',
            rng.chance(0.3) ? CREAM : (tint.map((v) => v * tone) as unknown as Vec3),
            0.1,
            0.3,
          );
          slab(d, 0.18, level, b + w, 0.12, level + tall, w - 0.001, 0, flat);
          b += w * 2;
        }
        if (rng.chance(0.2)) b += rng.range(0.03, 0.12);
      }
    },
  });

/** What stands on the slate of the school: a tune, and its name. */
export function tune(rng: Random): (readonly Vec2[])[] {
  const lines: (readonly Vec2[])[] = [...writing(rng, -0.55, 0.36, 0.8, 0.09)];
  const steps = [0, 2, 4, 2, 5, 4, 3, 1, 2, 0];
  for (const [row, y] of [0.02, -0.36].entries()) {
    const gap = 0.045;
    for (let k = 0; k < 5; k++)
      lines.push([
        [-0.66, y + k * gap],
        [0.66, y + k * gap],
      ]);
    // Clef: a loop that ends below the lines
    lines.push(
      Array.from({ length: 19 }, (_, k): Vec2 => {
        const t = k / 18;
        const a = -1.2 + t * 7.4;
        const r = 0.028 + 0.03 * t;
        return [-0.57 + Math.cos(a) * r * 0.8, y + gap * 1.3 + Math.sin(a) * r + t * 0.02];
      }),
      [
        [-0.575, y - 0.06],
        [-0.565, y + 0.1],
        [-0.55, y + 0.21],
        [-0.575, y + 0.24],
        [-0.59, y + 0.19],
      ],
    );
    steps.forEach((_, k) => {
      const n = steps[(k + row * 4) % steps.length]!;
      const [a, b] = [-0.42 + k * 0.112, y + n * gap * 0.5 + 0.02];
      const head = (r: number): Vec2[] =>
        Array.from({ length: 7 }, (__, i): Vec2 => {
          const t = (i / 6) * TAU;
          return [a + Math.cos(t) * r * 1.3, b + Math.sin(t) * r];
        });
      lines.push(head(0.016), head(0.008), [
        [a + 0.019, b],
        [a + 0.019, b + 0.12],
      ]);
      if (k % 3 === 1 && k < 9)
        lines.push([
          [a + 0.019, b + 0.12],
          [a + 0.131, y + steps[(k + 1 + row * 4) % steps.length]! * gap * 0.5 + 0.14],
        ]);
    });
  }
  return lines;
}

/** Colourful notes that hang on threads and turn in the draught. */
export function mobile(x: number, z: number, height: number, tints: readonly Vec3[]): Piece {
  return {
    x,
    z,
    draw(d) {
      brass(d);
      const y = height - 0.42;
      for (const [k, r] of [0.42, 0.3].entries()) {
        const a = k * 1.45 + 0.4;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        rod(d, [-c * r, y - k * 0.1, -s * r], [c * r, y - k * 0.1, s * r], 0.0045, 5);
        for (const side of [-1, 1]) {
          const long = 0.14 + ((k * 2 + side + 1) % 3) * 0.07;
          const p: Vec3 = [side * c * r, y - k * 0.1, side * s * r];
          rod(d, p, [p[0], p[1] - long, p[2]], 0.0025, 4);
          posed(
            d,
            [p[0], p[1] - long - 0.19, p[2]],
            [Math.sin(a + k), 0, Math.cos(a + k)],
            UP,
            (own) => {
              own.use('ceramic', tints[(k * 2 + (side + 1) / 2) % tints.length]!, 0.05, 0.3);
              const face = onWall(-0.006, 0, 0);
              cut(own, face, round(-0.028, 0.03, 0.036, 12, 0.78), 0.012, { back: true });
              cut(own, face, strip(0.002, 0.03, 0.19, 0.005), 0.012, { back: true });
              cut(
                own,
                face,
                [
                  [0.005, 0.14],
                  [0.05, 0.1],
                  [0.056, 0.125],
                  [0.005, 0.19],
                ],
                0.012,
                { back: true },
              );
            },
          );
          brass(d);
        }
      }
      rod(d, [0, y - 0.1, 0], [0, height, 0], 0.003, 4);
      lathe(
        d,
        0,
        0,
        [
          [0.012, height - 0.02],
          [0.035, height - 0.012],
          [0.035, height],
        ],
        9,
      );
    },
  };
}

/** Rings of dark wood in the floor. They spread like the sound of what stands in their middle. */
export function ripples(x: number, z: number, count: number): Piece {
  return {
    x,
    z,
    draw(d) {
      const y = 0.005;
      const steps = 40;
      const spot = (k: number, r: number): Vec3 => {
        const a = (k / steps) * TAU;
        return [Math.cos(a) * r, y, Math.sin(a) * r];
      };
      for (let n = 0; n < count; n++) {
        const r = 0.42 + n * 0.3 + n * n * 0.02;
        const w = 0.034 - n * 0.004;
        const pale = n / count;
        d.use(
          'plaster',
          [0.17 + pale * 0.16, 0.085 + pale * 0.08, 0.045 + pale * 0.04],
          0.25,
          0.4,
          0.95,
        );
        for (let k = 0; k < steps; k++)
          d.quad(spot(k, r - w), spot(k + 1, r - w), spot(k + 1, r + w), spot(k, r + w));
      }
    },
  };
}
