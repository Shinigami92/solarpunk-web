import { describe, expect, it } from 'vitest';
import { Journey } from '../src/gameplay/journey.ts';

describe('journey', () => {
  it('keeps the way in lines for each kind of travel', () => {
    const journey = new Journey();
    for (let x = 0; x <= 50; x++) journey.add(x, 0, 'walk');
    for (let x = 50; x <= 200; x++) journey.add(x, 0, 'glide');
    // A jump over the map is not a way.
    for (let x = 0; x <= 30; x++) journey.add(-500 + x, 90, 'ride');
    const legs = journey.legs();
    expect(legs.map(({ travel }) => travel)).toEqual([0, 2, 1]);
    expect(legs[0]!.points.at(-1)).toEqual(legs[1]!.points[0]);
    expect(legs[2]!.points[0]).toEqual([-500, 90]);
  });

  it('stays small in a long game and keeps both ends', () => {
    const journey = new Journey();
    for (let i = 0; i < 30000; i++) {
      journey.add(
        Math.cos(i / 300) * 700,
        Math.sin(i / 210) * 700,
        i % 3000 < 900 ? 'ride' : 'walk',
      );
    }
    expect(journey.length).toBeLessThanOrEqual(2400);
    expect(journey.length).toBeGreaterThan(900);
    const legs = journey.legs();
    expect(legs[0]!.points[0]).toEqual([700, 0]);
    // Thinned lines still have no gaps that a player would notice.
    const gaps = legs.flatMap(({ points }) =>
      points.slice(1).map(([x, z], i) => Math.hypot(x - points[i]![0], z - points[i]![1])),
    );
    expect(Math.max(...gaps)).toBeLessThan(140);
  });

  it('is saved and ignores nonsense', () => {
    const journey = new Journey();
    for (let x = 0; x <= 90; x += 9) journey.add(x, x, 'swim');
    const next = new Journey();
    next.load(journey.save());
    expect(next.legs()).toEqual(journey.legs());
    for (const wrong of [undefined, 'x', [1, 2], [1, 2, 99], [1, null, 0], [1e9, 0, 0]]) {
      const empty = new Journey();
      empty.load(wrong);
      expect(empty.length).toBe(0);
    }
  });
});
