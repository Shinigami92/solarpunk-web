import { describe, expect, it } from 'vitest';
import { hostLine, hostOf } from '../src/gameplay/hosts.ts';
import { NAMES } from '../src/world/life/neighbours.ts';
import type { SiteId } from '../src/world/plan/layout.ts';
import { OPEN_HOUSES, type RoomKind } from '../src/world/rooms/houses.ts';
import { OPEN_LOBBIES, type LobbyKind } from '../src/world/towers/lobby-list.ts';

/** Every house with its number among those of the same kind. */
const seen = new Map<RoomKind, number>();
const houses: (readonly [RoomKind | LobbyKind, number])[] = OPEN_HOUSES.map(({ kind }) => {
  const index = seen.get(kind) ?? 0;
  seen.set(kind, index + 1);
  return [kind, index] as const;
});
for (const { kind } of OPEN_LOBBIES) houses.push([kind, 0]);

const NONE: ReadonlySet<SiteId> = new Set();
const ALL: ReadonlySet<SiteId> = new Set(['solar', 'wind', 'garden', 'water', 'tram']);

describe('hosts of open houses', () => {
  it('has somebody else in every house', () => {
    const names = houses.map(([kind, index]) => hostOf(kind, index).name);
    expect(new Set([...names, ...NAMES]).size).toBe(names.length + NAMES.length);
  });

  it.each(houses)(
    'says hello once in the %s %d, and never the same twice in a row',
    (kind, index) => {
      const host = hostOf(kind, index);
      for (const awake of [false, true]) {
        const lines = Array.from(
          { length: 9 },
          (_, k) => hostLine(host, k, awake ? 1 : 0, awake ? ALL : NONE).words,
        );
        expect(lines.filter((line) => line === lines[0])).toHaveLength(1);
        lines.slice(1).forEach((line, k) => expect(line).not.toBe(lines[k]));
        // They have to fit into a toast.
        for (const line of lines) expect(line.length).toBeLessThan(125);
      }
    },
  );

  it('talks about the city as it is', () => {
    const bruno = hostOf('bakery', 0);
    expect(hostLine(bruno, 1, 0, NONE).words).not.toBe(hostLine(bruno, 1, 1, NONE).words);
    // The oven on the hill needs the mirrors, whatever blooms in front of the door.
    const amira = hostOf('bakery', 1);
    expect(hostLine(amira, 1, 1, NONE)).toEqual(hostLine(amira, 1, 0, NONE));
    expect(hostLine(amira, 1, 0, new Set(['solar'])).words).toContain('sunlight again');
  });
});
