import { houseNumber } from '../houses.ts';
import type { Furnish } from '../room.ts';
import { edda } from './stars-edda.ts';
import { navid } from './stars-navid.ts';

/** Two rooms for the stars: Edda's telescope on the terraces, and Navid's cushions in the centre. */
export const stars: Furnish = (room) => (houseNumber(room.lot) === 0 ? edda(room) : navid(room));
