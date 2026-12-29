import type { Root, RootLevel } from './riddle.ts';

type Island = RootLevel['islands'][number];

/**
 * Reads roots that are written as text: `0-1` joins two islands, `0>1` leads only one way, `=` is a
 * twin root, and `g` and `b` are gold and blue.
 */
export function parse(hint: string, islands: readonly Island[], text: string): RootLevel {
  const roots = text.split(' ').map((sign): Root => {
    const [, a, way, b, twin, color] = /^(\d)([->])(\d)(=?)([gb]?)$/.exec(sign)!;
    return {
      a: Number(a),
      b: Number(b),
      strands: twin ? 2 : 1,
      oneWay: way === '>',
      color: color === 'b' ? 1 : 0,
    };
  });
  return { hint, islands, roots, turns: /[gb]/.test(text) };
}

/** Levels that count for the light crystal. The others are for whoever wants more. */
export const MAIN_ROOTS = 4;

/**
 * Found by a program that rated a few million random root systems. From the second level on, only one
 * island leads to the end, or two. Whoever begins anywhere and walks without thinking gets through
 * the first level every fifth time, and through the last one less than once in a thousand times.
 */
export const ROOT_LEVELS: readonly RootLevel[] = [
  parse(
    'Take the light at any island and carry it over every root. A root that has drunk light rises and blooms, and nobody can walk over it again.',
    [
      [-1, 1],
      [0, 1],
      [-1, 2],
      [0, 0],
      [1, -1],
      [1, -2],
      [0, -1],
    ],
    '4-3 0-2 5-4 0-1 1-2 4-6 6-5 0-3',
  ),
  parse(
    'Roots with arrows of light carry it only one way. Count the ways into an island and out of it.',
    [
      [1, -1],
      [0, -1],
      [1, -2],
      [0, 0],
      [-1, 1],
      [-1, 0],
      [1, 0],
      [0, 1],
    ],
    '3-4 2-1 0>1 3-5 2-0 4-7 4>5 6-3 0>3 7-6',
  ),
  parse(
    'A twin root has two strands and drinks twice.',
    [
      [0, -1],
      [1, -1],
      [2, -1],
      [1, 0],
      [2, 0],
      [0, 0],
      [-1, -1],
      [-2, 0],
      [-1, 0],
    ],
    '7-8 5-1 4-3 5-0 2-1= 7-6 2-3 4-2 6-0 5-8 0-1',
  ),
  parse(
    'Gold and blue have to take turns. After a golden root comes a blue one, and the other way round.',
    [
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
      [-1, 1],
      [-2, 1],
      [-1, 0],
      [0, -1],
      [1, -1],
    ],
    '0-1g 2-1b 4-3b 8-2b 6-5b 7-8g 3-6g 7-3b 2-3g 2-0g 4-5g',
  ),
  parse(
    'Twins and arrows together. An island with an odd number of strands is a beginning or an end.',
    [
      [0, -2],
      [0, -1],
      [0, 0],
      [-1, 0],
      [1, -2],
      [1, -1],
      [1, 0],
      [0, 1],
      [1, 1],
    ],
    '2>3 4>0 2-1= 5>6 6-7 7>8 2-5 1-4 6-8 3-1 0-1=',
  ),
  parse(
    'Two colours and arrows. Look for the island that lets the light out more often than in.',
    [
      [0, 0],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [0, -1],
      [1, -2],
      [1, -1],
      [-1, -1],
      [1, 0],
    ],
    '4>7b 3-4b 0-8g 5>6b 6-4g 3-7g 2-1b 4>5g 6>8b 1-0g 3-0b 3-2g 6-0g',
  ),
  parse(
    'Everything at once. Pair the colours at each island, one to come and one to go.',
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [0, -1],
      [-1, -1],
      [-1, 2],
    ],
    '3-2g 5-6g 1>2b 1-0=g 3-0b 3-1b 8-3g 6>7b 4-0=g 4>5b 5-7g 4>8b 0-5b',
  ),
  parse(
    'The oldest roots of the Lily. There is exactly one way.',
    [
      [-1, 1],
      [0, 1],
      [1, 1],
      [2, 0],
      [2, -1],
      [1, 0],
      [0, 0],
      [-1, 2],
      [-1, 0],
    ],
    '0>1g 1>6g 5-6b 8>6b 3-4b 8-0g 0-7b 1-5b 2>3g 1-2=b 4-5g 2-5g 1-7g 0-6g',
  ),
];
