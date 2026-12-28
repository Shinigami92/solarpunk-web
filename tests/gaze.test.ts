import { describe, expect, it } from 'vitest';
import { Gaze } from '../src/player/gaze.ts';

/** A wall in front (yaw 0) and on the right side, open on the left. */
const free = (yaw: number): number => (Math.sin(yaw) > 0.5 ? 200 : 3);

function arrive(gaze: Gaze, start: number, hand = 0): number {
  let yaw = start;
  gaze.update(true, yaw, 1 / 60, free);
  for (let i = 0; i < 200; i++) {
    yaw += gaze.update(false, yaw, 1 / 60, free);
    if (i === 10) yaw += hand;
  }
  return yaw;
}

describe('view at the end of a lift', () => {
  it('turns from a wall to the open side', () => {
    const yaw = arrive(new Gaze(), 0);
    expect(free(yaw)).toBe(200);
    expect(yaw).toBeGreaterThan(0);
    expect(yaw).toBeLessThan(Math.PI);
  });

  it('stays where the view is open, and without a lift', () => {
    expect(arrive(new Gaze(), Math.PI / 2)).toBe(Math.PI / 2);
    expect(new Gaze().update(false, 0, 1 / 60, free)).toBe(0);
  });

  it('turns to a direction when asked to', () => {
    const gaze = new Gaze();
    let yaw = 3;
    gaze.toward(yaw, -Math.PI / 2);
    for (let i = 0; i < 200; i++) yaw += gaze.update(false, yaw, 1 / 60, free);
    // The short way round
    expect(yaw).toBeGreaterThan(3);
    expect(Math.cos(yaw + Math.PI / 2)).toBeGreaterThan(0.99);
  });

  it('leaves the view to the player as soon as they move it', () => {
    const gaze = new Gaze();
    const yaw = arrive(gaze, 0, -0.1);
    expect(free(yaw)).toBe(3);
  });
});
