import type { Furnish } from '../room.ts';
import { houseNumber } from '../houses.ts';
import { klara } from './print-klara.ts';
import { mateo } from './print-mateo.ts';

/** Two print shops: iron and lead in the old centre, boards of wood and reed paper at the canals. */
export const print: Furnish = (room) => (houseNumber(room.lot) === 0 ? klara(room) : mateo(room));
