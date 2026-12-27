import type { Random } from '../random.ts';
import type { Look } from './actors.ts';

/** Bits of the things that people can wear. The meshes hold one part for each of them. */
export const WEAR = {
  short: 1,
  bob: 2,
  bun: 3,
  curls: 4,
  straw: 5,
  hood: 6,
  cape: 7,
  scarf: 8,
  pack: 9,
  basket: 10,
  parasol: 11,
  apron: 12,
} as const;
export type Wear = keyof typeof WEAR;

export const OUTFITS = ['tunic', 'robe', 'jacket'] as const;
export type Outfit = (typeof OUTFITS)[number];
export const PALETTE_COUNT = 16;
export const SKIN_COUNT = 8;
export const HAIR_COUNT = 8;

export const wearing = (...names: Wear[]): number =>
  names.reduce((bits, name) => bits | (1 << WEAR[name]), 0);

export type Role = 'walk' | 'talk' | 'sit' | 'tend' | 'stand' | 'ride' | 'row';

/** A random person whose clothes fit to what they do. */
export function createLook(rng: Random, role: Role): Look {
  const work = role === 'tend';
  const outfit: Outfit = work
    ? 'jacket'
    : role === 'ride' || role === 'row'
      ? 'jacket'
      : rng.pick(['tunic', 'tunic', 'robe', 'robe', 'jacket'] as const);
  const things: Wear[] = [];
  const calm = role === 'walk' || role === 'talk' || role === 'stand';
  const child = role === 'walk' && rng.chance(0.08);
  if (!child && rng.chance(outfit === 'jacket' ? 0 : 0.14)) things.push('hood');
  else things.push(rng.pick(['short', 'short', 'bob', 'bob', 'bun', 'curls'] as const));
  const hat = !things.includes('hood') && !things.includes('curls') && !things.includes('bun');
  if (hat && rng.chance(work ? 0.85 : 0.16)) things.push('straw');
  if (outfit === 'jacket' && (work || rng.chance(0.4))) things.push('apron');
  if (calm && !child && rng.chance(0.26)) things.push('cape');
  else if (role !== 'sit' && rng.chance(role === 'walk' ? 0.24 : 0.1)) things.push('pack');
  if (!things.includes('hood') && !things.includes('bob') && rng.chance(0.3)) things.push('scarf');
  if (role === 'walk' && !child) {
    if (outfit !== 'jacket' && rng.chance(0.13)) things.push('parasol');
    else if (rng.chance(0.17)) things.push('basket');
  }
  return {
    outfit: OUTFITS.indexOf(outfit),
    skin: rng.int(0, SKIN_COUNT - 1),
    hair: rng.int(0, HAIR_COUNT - 1),
    palette: rng.int(0, PALETTE_COUNT - 1),
    wears: wearing(...things),
    scale: child ? rng.range(0.62, 0.8) : rng.range(0.93, 1.07),
    width: rng.range(0.94, 1.12),
  };
}

export const has = (look: Look, wear: Wear): boolean => (look.wears & (1 << WEAR[wear])) !== 0;
