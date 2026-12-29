import { describe, expect, it } from 'vitest';
import { buildCanoe, buildFerry, FREIGHTS, PADDLE } from '../src/rendering/life/boat-model.ts';
import type { WeaveMesh } from '../src/rendering/life/weave.ts';
import { STUFF } from '../src/rendering/life/workshop.ts';
import { CANOE_PLACES, FERRY_PLACES } from '../src/world/life/traffic.ts';

const code = ({ extra }: WeaveMesh, i: number): number => extra.tint!.data[i * 4 + 3]!;
const stuff = ({ extra }: WeaveMesh, i: number): number => extra.look!.data[i * 4]!;

describe('models of the boats', () => {
  const boats: [string, (fine: boolean) => WeaveMesh, number, number][] = [
    ['canoe', buildCanoe, 13000, 1700],
    ['ferry', buildFerry, 50000, 4000],
  ];

  it.each(boats)('%s keeps to its budget and floats', (_, build, near, far) => {
    for (const [fine, budget] of [
      [true, near],
      [false, far],
    ] as const) {
      const mesh = build(fine);
      expect([...mesh.position, ...mesh.normal].every(Number.isFinite)).toBe(true);
      expect(mesh.index.length / 3).toBeLessThan(budget);
      let [low, high] = [Infinity, -Infinity];
      for (let i = 0; i < mesh.position.length / 3; i++) {
        if (stuff(mesh, i) !== STUFF.hull || code(mesh, i) !== 0) continue;
        low = Math.min(low, mesh.position[i * 3 + 1]!);
        high = Math.max(high, mesh.position[i * 3 + 1]!);
      }
      // The keel is in the water and the edge above it.
      expect(low).toBeLessThan(-0.12);
      expect(high).toBeGreaterThan(0.25);
    }
  });

  it('leaves room for the people on board', () => {
    for (const [build, places, head] of [
      [buildCanoe, CANOE_PLACES, 1.2],
      [buildFerry, FERRY_PLACES, 1.75],
    ] as const) {
      const mesh = build(true);
      for (const { x, z } of places) {
        for (let i = 0; i < mesh.position.length / 3; i++) {
          if (code(mesh, i) > PADDLE - 2) continue;
          const [px, py, pz] = mesh.position.subarray(i * 3, i * 3 + 3);
          // Nothing reaches into the chest and the head.
          if (py! < 0.95 || py! > head) continue;
          expect(Math.hypot(px! - x, pz! - z)).toBeGreaterThan(0.16);
        }
      }
    }
  });

  it('has paddles, and one of three loads', () => {
    const mesh = buildCanoe(true);
    const codes = new Set(
      Array.from({ length: mesh.position.length / 3 }, (_, i) => code(mesh, i)),
    );
    for (let k = 1; k <= FREIGHTS; k++) expect(codes.has(-k)).toBe(true);
    expect([...codes].some((value) => value > PADDLE + 0.5)).toBe(true);
    // Everything between loads and paddles belongs to the boat itself.
    for (const value of codes) expect(value <= 0 || value > PADDLE - 1).toBe(true);
  });
});
