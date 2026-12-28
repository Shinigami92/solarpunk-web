import { describe, expect, it } from 'vitest';
import { PART } from '../src/rendering/life/tram-kit.ts';
import { buildDetailed, girth } from '../src/rendering/life/tram-model.ts';
import type { WeaveMesh } from '../src/rendering/life/weave.ts';
import { CABIN, doorOf, isFree, seatsOf } from '../src/world/life/cabin.ts';
import { SECTION } from '../src/world/life/tram.ts';

type P3 = [number, number, number];
const SECTIONS = [0, 1].map((index) => Object.assign(buildDetailed(index), { index }));

const slideOf = ({ extra }: WeaveMesh, vertex: number): number => extra.tint!.data[vertex * 4 + 3]!;
const partOf = ({ extra }: WeaveMesh, vertex: number): number => extra.look!.data[vertex * 4]!;

/** Places where a line along x crosses a mesh. The leaves of the doors can be open. */
function across(mesh: WeaveMesh, y: number, z: number, open = 0): number[] {
  const { position: p, index } = mesh;
  const hits: number[] = [];
  const point = (i: number): P3 => [
    p[i * 3]!,
    p[i * 3 + 1]!,
    p[i * 3 + 2]! + slideOf(mesh, i) * open,
  ];
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [point(index[i]!), point(index[i + 1]!), point(index[i + 2]!)];
    const d = (b[2] - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (b[1] - a[1]);
    if (Math.abs(d) < 1e-12) continue;
    const s = ((z - a[2]) * (c[1] - a[1]) - (c[2] - a[2]) * (y - a[1])) / d;
    const t = ((b[2] - a[2]) * (y - a[1]) - (z - a[2]) * (b[1] - a[1])) / d;
    if (s >= 0 && t >= 0 && s + t <= 1) hits.push(a[0] + s * (b[0] - a[0]) + t * (c[0] - a[0]));
  }
  return hits;
}

describe('the detailed tram', () => {
  it('consists of finite triangles that look the way of their normals', () => {
    for (const { shell, parts, glass } of SECTIONS) {
      for (const mesh of [shell, parts, glass]) {
        const { position: p, normal: n, index } = mesh;
        expect(p.every(Number.isFinite) && n.every(Number.isFinite)).toBe(true);
        let wrong = 0;
        for (let i = 0; i < index.length; i += 3) {
          const ids = [index[i]!, index[i + 1]!, index[i + 2]!];
          // Leaves of plants are seen from both sides.
          if (partOf(mesh, ids[0]!) === PART.garden) continue;
          const [a, b, c] = ids.map((k) => [p[k * 3]!, p[k * 3 + 1]!, p[k * 3 + 2]!]) as [
            P3,
            P3,
            P3,
          ];
          const u = b.map((v, k) => v - a[k]!) as P3;
          const v = c.map((w, k) => w - a[k]!) as P3;
          const front = [
            u[1] * v[2] - u[2] * v[1],
            u[2] * v[0] - u[0] * v[2],
            u[0] * v[1] - u[1] * v[0],
          ];
          const dot = [0, 1, 2].reduce(
            (sum, k) => sum + front[k]! * ids.reduce((all, id) => all + n[id * 3 + k]!, 0),
            0,
          );
          if (dot < -1e-9) wrong++;
        }
        expect(wrong).toBeLessThan(index.length / 3 / 200 + 1);
      }
    }
  });

  it('stays within its number of triangles', () => {
    for (const { shell, parts, glass } of SECTIONS) {
      // The shell is also drawn into every shadow map.
      expect(shell.index.length / 3).toBeLessThan(1600);
      expect(parts.index.length / 3).toBeLessThan(36000);
      expect(glass.index.length / 3).toBeLessThan(600);
    }
  });

  it('is the same on both sides, and only the leaves of the doors slide', () => {
    for (const { index, shell, glass } of SECTIONS) {
      for (const mesh of [shell, glass]) {
        let sum = 0;
        for (let i = 0; i < mesh.position.length / 3; i++) {
          sum += mesh.position[i * 3]!;
          if (slideOf(mesh, i) === 0) continue;
          expect(Math.abs(mesh.position[i * 3 + 2]! - doorOf(index))).toBeLessThan(CABIN.door);
        }
        expect(Math.abs(sum / mesh.position.length)).toBeLessThan(1e-3);
      }
    }
  });

  it('lets people look out of the windows, standing and sitting', () => {
    for (const { index, shell, parts } of SECTIONS) {
      let clear = 0;
      let all = 0;
      for (const { z } of seatsOf(index)) {
        for (const y of [1.35, 1.5, 1.96, 2.1]) {
          for (let k = -2; k <= 2; k++) {
            all++;
            const walls = [...across(shell, y, z + k * 0.12), ...across(parts, y, z + k * 0.12)];
            // Only the walls count, not the seats and bars in the middle.
            if (walls.every((x) => Math.abs(x) < 1.1 || Math.abs(x) > 1.35)) clear++;
          }
        }
      }
      expect(clear / all).toBeGreaterThan(0.75);
    }
  });

  it('closes its doors tightly and opens them all the way', () => {
    for (const { index, shell, parts } of SECTIONS) {
      const door = doorOf(index);
      for (const y of [0.5, 0.7]) {
        for (let dz = -0.68; dz <= 0.7; dz += 0.135) {
          // Both sides are closed.
          const closed = across(shell, y, door + dz);
          expect(closed.some((x) => x > 1.1)).toBe(true);
          expect(closed.some((x) => x < -1.1)).toBe(true);
        }
      }
      for (const y of [0.5, 1.2, 1.8, 2.2]) {
        for (let dz = -0.6; dz <= 0.6; dz += 0.1) {
          for (const mesh of [shell, parts]) {
            const open = across(mesh, y, door + dz, 1).filter((x) => Math.abs(x) > 0.75);
            expect([y, dz, open]).toEqual([y, dz, []]);
          }
        }
      }
    }
  });

  it('has nothing in the way where the player can walk', () => {
    for (const { index, parts } of SECTIONS) {
      const { position: p } = parts;
      const wrong = new Set<string>();
      for (let i = 0; i < p.length / 3; i++) {
        const [x, y, z] = [p[i * 3]!, p[i * 3 + 1]!, p[i * 3 + 2]!];
        if (y < CABIN.floor + 0.05 || y > CABIN.floor + 1.65) continue;
        if (Math.abs(x) > CABIN.half || Math.abs(z) > SECTION / 2 - 0.05) continue;
        if (isFree(index, x, z, 0)) wrong.add(`${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`);
      }
      expect([...wrong].slice(0, 8)).toEqual([]);
    }
  });

  it('is as wide as the numbers say', () => {
    expect(Math.max(...Array.from({ length: 60 }, (_, i) => girth(i * 0.055)))).toBeLessThan(1.251);
    // The sill of a door is close to the edge of the platforms.
    expect(girth(CABIN.floor)).toBeGreaterThan(1.15);
  });
});
