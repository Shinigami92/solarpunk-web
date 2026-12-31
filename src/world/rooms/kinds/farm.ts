import { houseNumber } from '../houses.ts';
import type { Furnish } from '../room.ts';
import { market } from './farm-market.ts';
import { water } from './farm-pond.ts';

/** Two indoor farms: Dalia's hall at the market, and Piet's house on the water in the wetlands. */
export const farm: Furnish = (room) => (houseNumber(room.lot) === 0 ? market(room) : water(room));
