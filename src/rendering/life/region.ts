/** Which material a part of a person has. Colours come from the instance. */
export const REGION = {
  skin: 0,
  /** Skin with lips, blush and stubble in place of the coordinates of cloth. */
  face: 1,
  eye: 2,
  /** Skin that moves down when the eye closes. */
  lid: 3,
  hair: 4,
  beard: 5,
  /** Main cloth with embroidery along the hem. */
  main: 6,
  /** Main cloth without it. */
  panel: 7,
  knit: 8,
  second: 9,
  legs: 10,
  pale: 11,
  trim: 12,
  leather: 13,
  sole: 14,
  straw: 15,
  metal: 16,
  rubber: 17,
  solar: 18,
  /** Skin that bends when the hand closes. */
  finger: 19,
  /** Buttons on a strip of main cloth. */
  placket: 20,
  glass: 21,
} as const;
