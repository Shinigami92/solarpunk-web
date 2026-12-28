import { Random } from '../random.ts';
import type { Look } from './actors.ts';

/** Bits of the things that people carry or wear over their clothes. */
export const WEAR = {
  /** Hair that lies flat, whatever the haircut is. It fits below a hat. */
  short: 1,
  straw: 2,
  cape: 3,
  scarf: 4,
  pack: 5,
  basket: 6,
  parasol: 7,
  apron: 8,
  glasses: 9,
  satchel: 10,
  earrings: 11,
  necklace: 12,
  cane: 13,
  chair: 14,
  belt: 15,
  /** Sits, so that skirts are cut in another way. */
  seat: 16,
} as const;
export type Wear = keyof typeof WEAR;

/** Body shapes. The first three have the proportions of women, the next three those of men. */
export const BODIES = ['slim', 'curvy', 'heavy', 'lean', 'broad', 'stout', 'child'] as const;
export type BodyName = (typeof BODIES)[number];
/** How far the shoulder joints are from their place in the skeleton, in metres. */
export const SHOULDER_SHIFT: Record<BodyName, number> = {
  slim: -0.018,
  curvy: -0.008,
  heavy: 0.02,
  lean: 0,
  broad: 0.026,
  stout: 0.032,
  child: -0.012,
};

/** Heads: five women, five men, two in between, two old women, two old men and three children. */
export const FACE = { woman: 0, man: 5, between: 10, oldWoman: 12, oldMan: 14, child: 16 } as const;
export const FACE_COUNT = 19;

export const HAIR_STYLES = [
  'bald',
  'crop',
  'short',
  'swept',
  'tousled',
  'bob',
  'long',
  'wavy',
  'bun',
  'ponytail',
  'braid',
  'pigtails',
  'afro',
  'curls',
  'locks',
  'fringe',
  'headscarf',
] as const;
export type HairStyle = (typeof HAIR_STYLES)[number];
export const BEARDS = ['none', 'stubble', 'moustache', 'goatee', 'short', 'full'] as const;
export type Beard = (typeof BEARDS)[number];

export const TOPS = [
  'tee',
  'shirt',
  'rolled',
  'sweater',
  'jacket',
  'vest',
  'tunic',
  'robe',
  'dress',
  'sundress',
  'tank',
  'overalls',
  'blouse',
] as const;
export type Top = (typeof TOPS)[number];
export const BOTTOMS = ['trousers', 'wide', 'shorts', 'skirt', 'longSkirt', 'bare'] as const;
export type Bottom = (typeof BOTTOMS)[number];
export const SHOES = ['shoes', 'boots', 'sandals', 'sneakers'] as const;
export type Shoe = (typeof SHOES)[number];

export const PALETTE_COUNT = 24;
export const SKIN_COUNT = 10;
export const HAIR_COUNT = 12;
/** Printed patterns. 0 is plain cloth. */
export const PRINT_COUNT = 10;
export const BORDER_COUNT = 4;

export const wearing = (...names: Wear[]): number =>
  names.reduce((bits, name) => bits | (1 << WEAR[name]), 0);

export type Role = 'walk' | 'talk' | 'sit' | 'tend' | 'stand' | 'ride' | 'row';

const GREY = [7, 8, 9] as const;

/** Hair colours that go with a skin colour. Grey comes with age, bright dye is rare. */
function hairColour(rng: Random, skin: number, old: boolean, bearded: boolean): number {
  const colour = rng.pick(skin < 4 ? [0, 1, 2, 2, 3, 3, 4, 5, 6] : [0, 0, 0, 1, 1, 2]);
  const grey = rng.pick(GREY);
  const dyed = rng.chance(0.045) ? rng.int(10, 11) : colour;
  return old ? grey : bearded ? colour : dyed;
}

/** A random person whose clothes fit to what they do. */
export function createLook(from: Random, role: Role): Look {
  // Own numbers for every person, so that a new kind of clothes never moves the crowd.
  const rng = new Random(from.int(0, 0x3fffffff));
  const work = role === 'tend';
  const active = role === 'ride' || role === 'row' || work;
  const calm = role === 'walk' || role === 'talk' || role === 'stand';
  const child = role === 'walk' && rng.chance(0.12);
  const old = !child && !active && rng.chance(0.17);
  /** 0 looks like a woman, 1 like a man, and some people are in between. */
  const kind = rng.next();
  const woman = kind < 0.47;
  const man = kind > 0.53;

  let body: BodyName;
  if (child) body = 'child';
  else if (woman) body = rng.pick(['slim', 'slim', 'curvy', 'curvy', 'curvy', 'heavy'] as const);
  else if (man) body = rng.pick(['lean', 'lean', 'broad', 'broad', 'stout'] as const);
  else body = rng.pick(['slim', 'lean'] as const);
  const face = child
    ? FACE.child + rng.int(0, 2)
    : old
      ? (woman ? FACE.oldWoman : FACE.oldMan) + rng.int(0, 1)
      : woman
        ? FACE.woman + rng.int(0, 4)
        : man
          ? FACE.man + rng.int(0, 4)
          : FACE.between + rng.int(0, 1);

  const skin = rng.int(0, SKIN_COUNT - 1);
  const curly = skin > 5;
  const things: Wear[] = [];
  let style: HairStyle;
  if (child) {
    style = woman
      ? rng.pick(curly ? ['pigtails', 'afro', 'braid'] : ['pigtails', 'bob', 'ponytail', 'long'])
      : rng.pick(curly ? ['crop', 'curls', 'afro'] : ['tousled', 'short', 'curls']);
  } else if (old) {
    style = woman
      ? rng.pick(['bun', 'bob', 'short', 'curls', 'headscarf'])
      : rng.pick(['fringe', 'fringe', 'bald', 'short', 'swept', 'crop']);
  } else if (woman) {
    style = curly
      ? rng.pick(['afro', 'locks', 'braid', 'curls', 'bun', 'crop', 'headscarf'])
      : rng.pick(['long', 'wavy', 'bob', 'bun', 'ponytail', 'braid', 'short', 'headscarf']);
  } else if (man) {
    style = curly
      ? rng.pick(['crop', 'crop', 'afro', 'locks', 'bald', 'curls'])
      : rng.pick(['short', 'swept', 'swept', 'tousled', 'crop', 'curls', 'bun', 'bald', 'fringe']);
  } else style = rng.pick(['bob', 'crop', 'tousled', 'curls', 'swept', 'bun']);
  const beard: Beard =
    child || !man
      ? 'none'
      : rng.pick([
          'none',
          'none',
          'none',
          'stubble',
          'stubble',
          'moustache',
          'goatee',
          'short',
          'short',
          'full',
        ]);

  let top: Top;
  let bottom: Bottom = rng.pick(['trousers', 'trousers', 'wide', 'shorts'] as const);
  if (work) top = rng.pick(['overalls', 'overalls', 'rolled', 'tee', 'vest']);
  else if (active) top = rng.pick(['tee', 'shirt', 'rolled', 'sweater', 'jacket', 'vest', 'tank']);
  else if (child)
    top = rng.pick(['tee', 'tee', 'sweater', 'overalls', woman ? 'sundress' : 'shirt']);
  else if (woman)
    top = rng.pick([
      'dress',
      'dress',
      'sundress',
      'sundress',
      'blouse',
      'blouse',
      'tunic',
      'robe',
      'tee',
      'shirt',
      'sweater',
      'jacket',
      'tank',
    ]);
  else
    top = rng.pick([
      'shirt',
      'shirt',
      'rolled',
      'rolled',
      'tee',
      'tee',
      'vest',
      'vest',
      'jacket',
      'jacket',
      'sweater',
      'tunic',
      'robe',
      'overalls',
    ]);
  if (work) bottom = 'trousers';
  if (top === 'overalls') bottom = 'trousers';
  if (old && bottom === 'shorts') bottom = 'trousers';
  if (
    woman &&
    calm &&
    ['blouse', 'tee', 'shirt', 'tank', 'sweater'].includes(top) &&
    rng.chance(0.5)
  )
    bottom = rng.pick(['skirt', 'longSkirt'] as const);
  if (top === 'dress' || top === 'sundress' || top === 'robe') bottom = 'bare';
  const shoe: Shoe = work
    ? 'boots'
    : rng.pick(['shoes', 'sneakers', 'sneakers', 'sandals', old ? 'shoes' : 'boots'] as const);

  // Hats lie on flat hair only.
  const hat = !['afro', 'bun', 'locks', 'headscarf', 'curls'].includes(style);
  if (hat && rng.chance(work ? 0.7 : 0.13)) things.push('straw');
  if (work && top !== 'overalls' && rng.chance(0.8)) things.push('apron');
  if (!['jacket', 'robe', 'overalls', 'vest'].includes(top) && calm && !child && rng.chance(0.13))
    things.push('cape');
  else if (role !== 'sit' && !work && rng.chance(role === 'walk' ? 0.22 : 0.08))
    things.push('pack');
  else if (calm && !child && rng.chance(0.2)) things.push('satchel');
  if (!things.includes('cape') && top !== 'overalls' && rng.chance(0.13)) things.push('scarf');
  if (rng.chance(old ? 0.5 : 0.16)) things.push('glasses');
  if (woman && !child && rng.chance(0.5)) things.push('earrings');
  if (woman && !child && !things.includes('scarf') && rng.chance(0.35)) things.push('necklace');
  if (['trousers', 'shorts', 'wide'].includes(bottom) && top !== 'overalls' && rng.chance(0.55))
    things.push('belt');
  if (role === 'sit') things.push('seat');
  let chair = false;
  // Wheelchairs need flat ground. The crowd takes them away where there is none.
  if ((role === 'walk' || role === 'talk') && !child) {
    chair = rng.chance(0.05);
    if (chair) {
      things.push('chair');
      if (bottom !== 'wide') bottom = 'trousers';
      if (['dress', 'sundress', 'robe', 'tunic'].includes(top)) top = 'shirt';
    } else if (role === 'walk' && old && rng.chance(0.4)) things.push('cane');
    else if (role === 'walk' && rng.chance(0.09)) things.push('parasol');
    else if (role === 'walk' && rng.chance(0.15)) things.push('basket');
  }
  const wears = wearing(
    ...things.filter((name) => !(chair && ['pack', 'cape', 'satchel'].includes(name))),
  );

  const age = child ? rng.next() : 0;
  const tall = woman ? rng.range(0.89, 1.0) : man ? rng.range(0.96, 1.08) : rng.range(0.92, 1.03);
  const cane = things.includes('cane');
  const standing = calm && !chair && !cane;
  return {
    body: BODIES.indexOf(body),
    face,
    style: HAIR_STYLES.indexOf(style),
    beard: BEARDS.indexOf(beard),
    top: TOPS.indexOf(top),
    bottom: BOTTOMS.indexOf(bottom),
    shoe: SHOES.indexOf(shoe),
    skin,
    hair: hairColour(rng, skin, old, beard !== 'none'),
    palette: rng.int(0, PALETTE_COUNT - 1),
    print: rng.chance(0.52) ? 0 : rng.int(1, PRINT_COUNT - 1),
    border: rng.int(0, BORDER_COUNT - 1),
    wears,
    scale: child ? 0.6 + age * 0.24 : old ? tall * 0.965 : tall,
    width: rng.range(0.965, 1.045),
    legs: child ? 0.9 + age * 0.06 : standing ? rng.range(0.965, 1.035) : 1,
    stoop: old ? rng.range(0.35, 1) * (chair || cane ? 0.25 : 1) : 0,
    head: child ? 1.46 - age * 0.24 : rng.range(0.97, 1.03),
    seed: rng.next(),
  };
}

export const has = (look: Look, wear: Wear): boolean => (look.wears & (1 << WEAR[wear])) !== 0;
