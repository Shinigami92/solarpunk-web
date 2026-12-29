import { describe, expect, it } from 'vitest';
import {
  type BikeShape,
  buildBicycle,
  CITY_BIKE,
  LOADS,
  OWN_BIKE,
  TURNS,
} from '../src/rendering/life/bicycle.ts';
import type { WeaveMesh } from '../src/rendering/life/weave.ts';
import { STUFF } from '../src/rendering/life/workshop.ts';
import { apply, bone, GRIP, poseOf } from '../src/world/life/poses.ts';

interface Vertex {
  p: [number, number, number];
  stuff: number;
  turns: number;
  load: number;
}

function vertices({ position, extra }: WeaveMesh): Vertex[] {
  const { look, tint } = extra;
  return Array.from({ length: position.length / 3 }, (_, i) => {
    const code = tint!.data[i * 4 + 3]!;
    const load = Math.floor((code + 0.5) / 10);
    return {
      p: [position[i * 3]!, position[i * 3 + 1]!, position[i * 3 + 2]!],
      stuff: look!.data[i * 4]!,
      turns: code - load * 10,
      load,
    };
  });
}

describe('models of the bicycles', () => {
  const shapes: [string, BikeShape, boolean][] = [
    ['near', CITY_BIKE, true],
    ['far', CITY_BIKE, false],
    ['own', OWN_BIKE, true],
  ];

  it.each(shapes)('stands on the ground with both wheels: %s', (_, shape, fine) => {
    const mesh = buildBicycle(shape, fine);
    expect([...mesh.position, ...mesh.normal].every(Number.isFinite)).toBe(true);
    const all = vertices(mesh);
    const lowest = Math.min(...all.map(({ p }) => p[1]));
    expect(lowest).toBeGreaterThan(-0.004);
    for (const [turns, z] of [
      [TURNS.front, shape.front],
      [TURNS.rear, shape.rear],
    ] as const) {
      const wheel = all.filter((v) => v.turns === turns);
      expect(Math.min(...wheel.map(({ p }) => p[1]))).toBeLessThan(0.02);
      // Nothing of a wheel reaches further than its tyre, or it would cut into the frame.
      for (const { p } of wheel)
        expect(Math.hypot(p[1] - shape.wheel, p[2] - z)).toBeLessThan(shape.wheel + 0.001);
    }
  });

  it('has the grips where the hands of the riders are', () => {
    const pose = poseOf('cycle', 0.3);
    const left = apply(
      pose[bone('chest')]!,
      apply(pose[bone('handL')]!, [-GRIP[0], GRIP[1], GRIP[2]]),
    );
    left.forEach((value, i) => expect(Math.abs(value - CITY_BIKE.grip[i]!)).toBeLessThan(0.03));
  });

  it('shows one of three loads and keeps to its budget', () => {
    const near = buildBicycle(CITY_BIKE, true);
    const far = buildBicycle(CITY_BIKE, false);
    expect(new Set(vertices(near).map(({ load }) => load))).toEqual(
      new Set(Array.from({ length: LOADS + 1 }, (_, i) => i)),
    );
    expect(near.index.length / 3).toBeLessThan(19000);
    expect(far.index.length / 3).toBeLessThan(2000);
    // The own bicycle always has all of its parts.
    const own = vertices(buildBicycle(OWN_BIKE, true));
    expect(own.every(({ load }) => load === 0)).toBe(true);
    for (const stuff of [STUFF.wicker, STUFF.dial, STUFF.cells, STUFF.glow, STUFF.chain])
      expect(own.some((v) => v.stuff === stuff)).toBe(true);
  });
});
