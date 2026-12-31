import type { Lot } from '../plan/buildings.ts';

/** What the open hall in the foot of a skyscraper looks like. Each has a file `lobby-….ts`. */
export type LobbyKind = 'grove' | 'spring' | 'loom';

/** Names for the map. */
export const LOBBY_NAMES: Record<LobbyKind, string> = {
  grove: 'Cherry House',
  spring: 'Spring House',
  loom: 'Weavers House',
};

export interface OpenLobby {
  kind: LobbyKind;
  /** The skyscraper that stands here has the hall. */
  near: readonly [x: number, z: number];
}

/** On the way through the middle of the city, and only where the ground lies below the floor. */
export const OPEN_LOBBIES: readonly OpenLobby[] = [
  { kind: 'grove', near: [36, -115] },
  { kind: 'spring', near: [-9, -159] },
  { kind: 'loom', near: [107, -258] },
];

/** The hall of a skyscraper, or nothing if its foot stays closed. */
export const lobbyOf = (lot: Lot): LobbyKind | undefined =>
  lot.roof === 'tower'
    ? OPEN_LOBBIES.find(({ near: [x, z] }) => Math.hypot(lot.x - x, lot.z - z) < 6)?.kind
    : undefined;
