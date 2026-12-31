import { houseNumber } from '../houses.ts';
import type { Furnish } from '../room.ts';
import { ada } from './home-ada.ts';
import { bram } from './home-bram.ts';
import { emil } from './home-emil.ts';
import { kaya } from './home-kaya.ts';
import { rosa } from './home-rosa.ts';
import { wanda } from './home-wanda.ts';

/** In the order of the houses, which is also that of the hosts in `gameplay/hosts.ts`. */
const HOMES = [ada, bram, wanda, kaya, rosa, emil];

/** Somebody lives here and leaves the door open. Each home belongs to the person who tells of it. */
export const home: Furnish = (room) => HOMES[houseNumber(room.lot)]!(room);
