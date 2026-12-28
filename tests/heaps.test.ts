import { describe, expect, it } from 'vitest';
import { bakeHeaps, planHeaps, STRIP } from '../src/world/sky/heaps.ts';

const SUN = 3.45;
const { width, height } = STRIP;

describe('heaped clouds', () => {
  const heaps = planHeaps(SUN);
  const pixels = bakeHeaps(heaps, SUN, [0.5, 0.045]);
  const cover = (x: number, y: number): number => pixels[(y * width + x) * 4 + 3]!;

  it('leave open sky at the top and below the horizon', () => {
    for (let x = 0; x < width; x += 7) {
      expect(cover(x, height - 1)).toBe(0);
      expect(cover(x, 0)).toBe(0);
    }
  });

  it('never stand in front of the sun in the afternoon', () => {
    const x = Math.round((SUN / (Math.PI * 2)) * width);
    const y = Math.round(((0.5 - STRIP.low) / (STRIP.high - STRIP.low)) * height);
    for (let dx = -120; dx <= 120; dx += 8) expect(cover(x + dx, y)).toBe(0);
  });

  it('close the circle without a seam', () => {
    let jump = 0;
    for (let y = 0; y < height; y++) jump += Math.abs(cover(0, y) - cover(width - 1, y));
    expect(jump / height).toBeLessThan(6);
  });

  it('carry light that is never stronger than their cover', () => {
    let wrong = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (Math.max(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!) > pixels[i + 3]!) wrong++;
    }
    expect(wrong).toBe(0);
  });
});
