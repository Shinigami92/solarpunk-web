import type { Furnish } from '../room.ts';
import { houseNumber } from '../houses.ts';
import { kofi } from './radio-kofi.ts';
import { samira } from './radio-samira.ts';

/** Two radio stations: one of records and letters, one that is loud. */
export const radio: Furnish = (room) => (houseNumber(room.lot) === 0 ? kofi(room) : samira(room));
