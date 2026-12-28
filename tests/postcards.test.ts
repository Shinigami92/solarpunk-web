import { describe, expect, it } from 'vitest';
import {
  motifIn,
  MOTIFS,
  shareOf,
  type MotifId,
  type Place,
  type Shot,
  type Subjects,
} from '../src/gameplay/postcards.ts';
import { createGoals } from '../src/gameplay/goals.ts';
import { Progress } from '../src/gameplay/state.ts';
import { createPlan } from '../src/world/plan/plan.ts';

const shot: Shot = { x: 0, y: 1.7, z: 0, yaw: 0, pitch: 0, fov: 1.2, aspect: 16 / 9, dusk: 0 };
const open = (): null => null;

function only(id: MotifId, place: Place): Subjects {
  const none = Object.fromEntries(MOTIFS.map((motif) => [motif.id, () => []]));
  return { ...none, [id]: () => [place] } as unknown as Subjects;
}

describe('postcards', () => {
  it('measure how much of the picture something fills', () => {
    const ahead = { x: 0, y: 1.7, z: -10 };
    const half = Math.tan(0.6) * 10;
    expect(shareOf(shot, ahead, half * 2)).toBeCloseTo(1);
    expect(shareOf(shot, { ...ahead, z: -20 }, half * 2)).toBeCloseTo(0.5);
    // Behind the camera, and outside of the picture
    expect(shareOf(shot, { ...ahead, z: 10 }, 5)).toBe(0);
    expect(shareOf(shot, { ...ahead, x: 30 }, 5)).toBe(0);
    expect(shareOf(shot, { ...ahead, x: 10 }, 5)).toBeGreaterThan(0);
  });

  it('follow the direction of the view', () => {
    // A yaw of a quarter looks to -x, and a positive pitch looks up.
    expect(shareOf({ ...shot, yaw: Math.PI / 2 }, { x: -10, y: 1.7, z: 0 }, 4)).toBeGreaterThan(0);
    expect(shareOf({ ...shot, yaw: Math.PI / 2 }, { x: 10, y: 1.7, z: 0 }, 4)).toBe(0);
    const high = { x: 0, y: 41.7, z: -10 };
    expect(shareOf(shot, high, 4)).toBe(0);
    expect(shareOf({ ...shot, pitch: 1.3 }, high, 4)).toBeGreaterThan(0);
  });

  it('are found near enough, in free view, and new ones first', () => {
    const ducks = only('ducks', { x: 0, y: 0.2, z: -4 });
    expect(motifIn(shot, ducks, new Set(), open)?.id).toBe('ducks');
    expect(motifIn(shot, only('ducks', { x: 0, y: 0, z: -40 }), new Set(), open)).toBeUndefined();
    expect(motifIn(shot, ducks, new Set(), () => 1)).toBeUndefined();
    const both = { ...ducks, drone: () => [{ x: 0, y: 1.7, z: -3 }] };
    expect(motifIn(shot, both, new Set(['drone']), open)?.id).toBe('ducks');
    expect(motifIn(shot, both, new Set(['drone', 'ducks']), open)?.id).toBe('drone');
  });

  it('of things without a solid body need a free view up to them', () => {
    const whale = only('whale', { x: 0, y: 6, z: -60 });
    expect(motifIn(shot, whale, new Set(), open)?.id).toBe('whale');
    expect(
      motifIn(shot, whale, new Set(), (_from, _to, distance) => distance - 15),
    ).toBeUndefined();
    // The wall of the turbine is the turbine itself.
    const turbine = only('turbine', { x: 0, y: 6, z: -60 });
    const itself = motifIn(shot, turbine, new Set(), (_from, _to, distance) => distance - 15);
    expect(itself?.id).toBe('turbine');
  });

  it('of the evening and from above need the right moment and place', () => {
    const evening = only('evening', { x: 0, y: 60, z: -300 });
    expect(motifIn(shot, evening, new Set(), open)).toBeUndefined();
    expect(motifIn({ ...shot, dusk: 0.9 }, evening, new Set(), open)?.id).toBe('evening');
    const city = only('city', { x: 0, y: 100, z: -400 });
    expect(motifIn(shot, city, new Set(), open)).toBeUndefined();
    expect(motifIn({ ...shot, y: 140 }, city, new Set(), open)?.id).toBe('city');
  });

  it('of fish are for divers only', () => {
    const fish = only('fish', { x: 0, y: -1.5, z: -3 });
    expect(motifIn({ ...shot, y: 0.4 }, fish, new Set(), open)).toBeUndefined();
    expect(motifIn({ ...shot, y: -1 }, fish, new Set(), open)?.id).toBe('fish');
  });

  it('bring a seed each and survive a reload', () => {
    const goals = createGoals(createPlan());
    const data = new Map<string, string>();
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
      removeItem: (key: string) => void data.delete(key),
    };
    const progress = new Progress(goals);
    progress.cards.add('ducks').add('whale');
    expect(progress.carried).toBe(2);
    expect(progress.plant(0)).toBe(true);
    progress.save(storage);
    const next = new Progress(goals);
    expect(next.load(storage)).toBe(true);
    expect([...next.cards]).toEqual(['ducks', 'whale']);
    expect(next.hearts.has(0)).toBe(true);
    expect(next.carried).toBe(1);
    next.clear();
    expect(next.carried).toBe(0);
  });
});
