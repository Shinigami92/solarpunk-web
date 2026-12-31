import type { GardenId } from '../world/plan/layout.ts';
import { BLUE, GREEN, RED, WHITE, type Level, type Piece, type Way } from './light.ts';

export interface LightGarden {
  id: GardenId;
  /** The first levels, which explain themselves and give a crystal each. */
  levels: readonly (Level & { hint: string })[];
}

/** Levels of a garden that give a crystal. */
export const MAIN_LEVELS = 4;

const COLORS: Record<string, number> = {
  R: RED,
  G: GREEN,
  Y: RED | GREEN,
  B: BLUE,
  M: RED | BLUE,
  C: GREEN | BLUE,
  W: WHITE,
};

/**
 * Reads a level that is drawn as text, seen from above. Two signs stand for one cell:
 * `>W` lantern with direction and colour, `*C` flower, `/` and `\\` mirrors, with a number if they
 * are linked, `x/` crystal, `P` prism, `=M` coloured glass, `b0` bud and `#0` gate.
 */
export function parse(rows: readonly string[]): Level {
  const pieces: Piece[] = [];
  rows.forEach((row, z) =>
    row
      .trim()
      .split(/\s+/)
      .forEach((sign, x) => {
        const [first = '.', second = ''] = sign;
        const cell = { x, z };
        const number = Number(second);
        const color = COLORS[second] ?? WHITE;
        const way = '>v<^'.indexOf(first);
        if (way >= 0) pieces.push({ ...cell, kind: 'lantern', way: way as Way, color });
        else if (first === '*') pieces.push({ ...cell, kind: 'flower', color });
        else if (first === '/' || first === '\\') {
          const link = second === '' ? {} : { link: number };
          pieces.push({ ...cell, kind: 'mirror', turn: first === '/' ? 0 : 1, ...link });
        } else if (first === 'x') {
          pieces.push({ ...cell, kind: 'crystal', turn: second === '/' ? 0 : 1 });
        } else if (first === 'P') pieces.push({ ...cell, kind: 'prism' });
        else if (first === '=') pieces.push({ ...cell, kind: 'glass', color });
        else if (first === 'b') pieces.push({ ...cell, kind: 'bud', gate: number });
        else if (first === '#') pieces.push({ ...cell, kind: 'gate', gate: number });
      }),
  );
  return { size: rows.length, pieces };
}

/**
 * Found by a program that tried millions of random gardens. Each one has exactly one solution, needs
 * every mirror, and somebody who only ever makes turns that open more flowers gets stuck.
 */
export const LIGHT_LEVELS: readonly LightGarden[] = [
  {
    id: 'mirrors',
    levels: [
      {
        hint: 'Every mirror has two sides and two positions. The crystal lets half of the light through and reflects the other half.',
        ...parse([
          String.raw`.  .  *W .  .  .  .`,
          String.raw`\  .  x\ .  .  .  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`/  .  \  .  .  .  <W`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  .  *W .  .  .  .`,
        ]),
      },
      {
        hint: 'Light may pass the same crystal twice. Look where a beam comes from, not only where it goes.',
        ...parse([
          String.raw`.  *W .  .  .  .  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`>W /  .  \  .  .  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  x\ .  .  .  *W .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  /  .  \  .  .  .`,
        ]),
      },
      {
        hint: 'Two lanterns now. A flower that is already open may have to close again on the way.',
        ...parse([
          String.raw`.  \  .  \  .  .  .`,
          String.raw`>W \  /  .  .  .  *W`,
          String.raw`.  *W /  \  .  .  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  .  x/ .  *W .  .`,
          String.raw`.  .  ^W .  .  .  .`,
        ]),
      },
      {
        hint: 'Most mirrors here bend two beams at once. Follow the light backwards, from the flower to the lantern.',
        ...parse([
          String.raw`.  .  *W .  .  .  .`,
          String.raw`.  \  x\ .  .  .  <W`,
          String.raw`>W .  .  \  .  .  .`,
          String.raw`*W x/ .  /  .  /  .`,
          String.raw`.  /  .  .  .  /  .`,
          String.raw`*W .  .  \  .  .  .`,
          String.raw`.  .  \  .  *W .  .`,
        ]),
      },
    ],
  },
  {
    id: 'colours',
    levels: [
      {
        hint: 'A flower opens only in its own colour. Red and blue light together make magenta.',
        ...parse([
          String.raw`.  .  \  .  .  *M .`,
          String.raw`>B .  /  .  .  \  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  .  \  x/ .  .  <R`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  .  .  *R .  .  .`,
        ]),
      },
      {
        hint: 'Too much light is as wrong as too little. Two flowers want red alone. Red and blue meet only at the third one.',
        ...parse([
          String.raw`.  .  *R /  *R .  .`,
          String.raw`/  .  .  .  x\ \  .`,
          String.raw`/  .  .  x/ .  .  <R`,
          String.raw`.  .  .  *M .  .  <B`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  .  .  .  \  \  .`,
          String.raw`.  .  .  .  .  .  .`,
        ]),
      },
      {
        hint: 'The prism sends red to the left, green straight on and blue to the right.',
        ...parse([
          String.raw`.  .  .  .  .  *Y .`,
          String.raw`.  .  \  .  .  P  *C`,
          String.raw`/  .  .  \  .  .  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`/  .  .  .  .  \  .`,
          String.raw`.  .  /  x\ .  .  <W`,
          String.raw`.  .  .  *M .  .  .`,
        ]),
      },
      {
        hint: 'Coloured glass lets only its own colour through. White is red, green and blue together.',
        ...parse([
          String.raw`.  .  *G .  vW .  .`,
          String.raw`\  .  x\ .  .  .  .`,
          String.raw`.  .  .  \  \  \  .`,
          String.raw`.  .  .  =M .  .  *R`,
          String.raw`/  .  .  /  .  P  /`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  .  ^G *C \  *G .`,
        ]),
      },
    ],
  },
  {
    id: 'gates',
    levels: [
      {
        hint: 'Mirrors that carry the same sign turn together.',
        ...parse([
          String.raw`.  /  .  .  /1 .  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  /1 .  .  /0 .  /0`,
          String.raw`.  .  .  .  .  .  *W`,
          String.raw`*W .  .  .  x\ .  .`,
          String.raw`.  .  .  .  ^W .  .`,
        ]),
      },
      {
        hint: 'Three pairs of linked mirrors. Find the one that can stay as it is.',
        ...parse([
          String.raw`.  .  .  .  *W .  .`,
          String.raw`.  .  \2 .  \1 .  <W`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`>W .  \1 .  .  .  .`,
          String.raw`.  .  .  .  x\ \  .`,
          String.raw`.  .  *W .  \2 \0 .`,
          String.raw`.  .  .  .  /0 .  *W`,
        ]),
      },
      {
        hint: 'The bud opens the gate with its sign, but only while light touches it.',
        ...parse([
          String.raw`.  .  .  .  .  vW .`,
          String.raw`\  .  .  .  \  .  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`\  /  .  .  .  .  .`,
          String.raw`*W #0 .  .  .  x/ *W`,
          String.raw`b0 x\ .  .  /  /  .`,
          String.raw`.  ^W .  .  *W .  .`,
        ]),
      },
      {
        hint: 'Two gates, and one of them hides the light that opens the other.',
        ...parse([
          String.raw`/1 .  \  b0 .  *W .`,
          String.raw`\0 .  #0 x\ .  x\ <W`,
          String.raw`.  .  .  \1 \0 .  .`,
          String.raw`.  .  .  .  .  .  .`,
          String.raw`.  \  \  .  x\ #1 *W`,
          String.raw`.  .  .  .  .  /  *W`,
          String.raw`.  ^W .  .  b1 .  .`,
        ]),
      },
    ],
  },
];
