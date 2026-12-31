import { houseNumber } from '../houses.ts';
import type { Furnish } from '../room.ts';
import { noam } from './school-noam.ts';
import { ines } from './school-ines.ts';

/** In the order of the houses, which is also that of the hosts in `gameplay/hosts.ts`. */
const SCHOOLS = [noam, ines];

/** Learning by doing. Each school belongs to the person who teaches there. */
export const school: Furnish = (room) => SCHOOLS[houseNumber(room.lot)]!(room);
