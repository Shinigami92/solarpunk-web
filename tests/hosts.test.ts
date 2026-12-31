import { describe, expect, it } from 'vitest';
import { hostLine } from '../src/gameplay/hosts.ts';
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

describe('hosts of open houses', () => {
  it('has somebody else in every house', () => {
    const titles = houses.map(([kind, index]) => hostLine(kind, index, 0, 0).title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it.each(houses)(
    'says hello once in the %s %d, and never the same twice in a row',
    (kind, index) => {
      for (const bloom of [0, 1]) {
        const lines = Array.from({ length: 9 }, (_, k) => hostLine(kind, index, k, bloom).words);
        expect(lines.filter((line) => line === lines[0])).toHaveLength(1);
        lines.slice(1).forEach((line, k) => expect(line).not.toBe(lines[k]));
        // They have to fit into a toast.
        for (const line of lines) expect(line.length).toBeLessThan(125);
      }
    },
  );

  it('talks about the city as it is', () => {
    expect(hostLine('bakery', 0, 1, 0).words).not.toBe(hostLine('bakery', 0, 1, 1).words);
  });
});
