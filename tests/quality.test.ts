import { describe, expect, it } from 'vitest';
import { needsReload, qualityOf, ResolutionGuard } from '../src/rendering/quality.ts';

const run = (guard: ResolutionGuard, gpu: number | null, seconds: number, fps = 60): number => {
  let changes = 0;
  for (let t = 0; t < seconds; t += 1 / fps) if (guard.update(gpu, 1 / fps)) changes++;
  return changes;
};

describe('ResolutionGuard', () => {
  it('keeps the full resolution while all pictures arrive in time', () => {
    const guard = new ResolutionGuard();
    // A chip with a lowered clock works for almost the whole time and is still fast enough.
    expect(run(guard, 16.4, 60)).toBe(0);
    expect(guard.scale).toBe(1);
  });

  it('gets smaller step by step under load and stops at a limit', () => {
    const guard = new ResolutionGuard();
    expect(run(guard, 25, 40, 40)).toBe(3);
    expect(guard.scale).toBeCloseTo(0.67);
    expect(guard.detail).toBeLessThan(0.7);
  });

  it('does not blame the graphics chip when the rest is slow', () => {
    expect(run(new ResolutionGuard(), 6, 40, 40)).toBe(0);
  });

  it('ignores a short stall and the time in another tab', () => {
    const guard = new ResolutionGuard();
    run(guard, 12, 2);
    run(guard, 30, 0.2, 30);
    expect(guard.update(12, 30)).toBe(false);
    expect(run(guard, 12, 20)).toBe(0);
  });

  it('returns to the full resolution after a calm phase', () => {
    const guard = new ResolutionGuard();
    run(guard, 25, 3.2, 40);
    expect(guard.scale).toBeLessThan(1);
    expect(run(guard, 13, 24)).toBe(1);
    expect(guard.scale).toBe(1);
  });

  it('does not jump to and fro when the full resolution is too much', () => {
    const guard = new ResolutionGuard();
    let changes = 0;
    for (let t = 0; t < 600; t += 0.5) {
      const heavy = guard.scale === 1;
      changes += run(guard, heavy ? 22 : 15, 0.5, heavy ? 45 : 60);
    }
    expect(changes).toBeLessThan(12);
  });

  it('does nothing without measurements', () => {
    expect(run(new ResolutionGuard(), null, 20)).toBe(0);
  });

  it('is content with the limit that the player has set', () => {
    const guard = new ResolutionGuard();
    guard.rate = 30;
    for (let i = 0; i < 30 * 12; i++) guard.update(20, 1 / 30);
    expect(guard.scale).toBe(1);
    for (let i = 0; i < 20 * 12; i++) guard.update(40, 1 / 20);
    expect(guard.scale).toBeLessThan(1);
  });
});

describe('custom quality', () => {
  const custom = {
    lines: 1440,
    shadows: 2048,
    textures: 1024,
    grass: 1,
    plants: 1,
    life: 1,
    occlusion: true,
    shafts: true,
    bloom: true,
  };

  it('starts with the values of the highest preset', () => {
    expect(qualityOf({ quality: 'custom', custom })).toEqual(
      qualityOf({ quality: 'high', custom }),
    );
  });

  it('knows which changes need a reload', () => {
    const now = qualityOf({ quality: 'custom', custom });
    const change = (part: Partial<typeof custom>): boolean =>
      needsReload(now, qualityOf({ quality: 'custom', custom: { ...custom, ...part } }));
    expect(change({ lines: 900, grass: 0.2, plants: 0.5 })).toBe(false);
    expect(change({ shadows: 1024 })).toBe(true);
    expect(change({ bloom: false })).toBe(true);
  });
});
