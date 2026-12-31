import { orb, plank, rod, rope, slab, strokes } from '../../street/craft.ts';
import { coil } from '../../street/goods.ts';
import { wood } from '../../street/kinds.ts';
import { hoop } from '../../street/shapes.ts';
import type { Vec2, Vec3 } from '../../surface.ts';
import type { Draft } from '../../towers/draft.ts';
import type { Piece, Room } from '../room.ts';
import { head } from './farm-things.ts';
import { flat, glaze, matt } from './home-things.ts';

/** The house around the pond: painted boards, a deck around the water, and a net on the wall. */

const grey = (d: Draft, tone: number, seed: number): void =>
  void d.use('beam', [0.86 * tone, 0.8 * tone, 0.7 * tone], 0.15, seed);

/** Strips over the joints of the painted boards. */
export function battens(room: Room): Piece {
  const { x0, x1, z0, z1, height, door } = room;
  return {
    x: 0,
    z: 0,
    large: true,
    draw(d, rng) {
      const [low, high] = [0.95, height - 0.02];
      const strip = (x: number, z: number, hx: number, hz: number, from = low): void => {
        const g = rng.range(0.9, 1.12);
        d.use('plaster', [0.27 * g, 0.6 * g, 0.66 * g], 0.05, 0.4);
        slab(d, x, from, z, hx, high, hz, 0, flat);
      };
      const wide = Math.round((z1 - z0) / 0.56);
      for (let k = 1; k < wide; k++) {
        const z = z0 + ((z1 - z0) * k) / wide;
        strip(x0 + 0.008, z, 0.008, 0.024);
        const open =
          room.windows.some((w) => Math.abs(w.z - z) < w.half + 0.24) ||
          Math.abs(door.z - z) < door.half + 0.34;
        if (!open) strip(x1 - 0.008, z, 0.008, 0.024);
      }
      const deep = Math.round((x1 - x0) / 0.56);
      for (let k = 1; k < deep; k++) {
        const x = x0 + ((x1 - x0) * k) / deep;
        strip(x, z0 + 0.008, 0.024, 0.008);
        strip(x, z1 - 0.008, 0.024, 0.008);
      }
    },
  };
}

/** Boards around the pond, each one towards its middle. */
export function ringDeck(
  x: number,
  z: number,
  inner: number,
  outer: number,
  from: number,
  to: number,
): Piece {
  return {
    x,
    z,
    large: true,
    draw(d, rng) {
      const count = Math.round(((to - from) * outer) / 0.2);
      for (let k = 0; k < count; k++) {
        const e = (i: number, q: number): Vec3 => {
          const a = from + ((k + i) / count) * (to - from);
          return [Math.cos(a) * q, 0.024, Math.sin(a) * q];
        };
        const out = outer + rng.range(-0.05, 0.05);
        const g = rng.range(0.82, 1.14);
        d.use('timber', [1.5 * g, 1.42 * g, 1.24 * g], 0.2, rng.next());
        const [a, b, c, f] = [e(0.04, inner), e(0.96, inner), e(0.96, out), e(0.04, out)];
        d.quad(a, b, c, f);
        const low = ([px, , pz]: Vec3): Vec3 => [px, 0, pz];
        d.quad(low(f), f, c, low(c));
      }
    },
  };
}

/** Great net on a wall, with floats of cork and glass, and the oars of a boat that has retired. */
export function bigNet(x: number, z: number, turn: number, half: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    draw(d, rng) {
      const high = 2.62;
      const top = (u: number): number =>
        high - 0.16 * Math.sin(((u / half + 1) / 2) * Math.PI * 3) ** 2;
      const point = (i: number, j: number): Vec2 => {
        const u = -half + (i / 26) * half * 2;
        const t = j / 9;
        const long = 1.02 + 0.22 * Math.sin((u / half) * 2.2 + 0.6);
        return [u * (1 - 0.07 * t), top(u) - t * long];
      };
      const lines: Vec2[][] = [];
      for (let i = -9; i <= 26; i++)
        for (const way of [1, -1]) {
          const line: Vec2[] = [];
          for (let j = 0; j <= 9; j++) {
            const k = way > 0 ? i + j : 26 - i - j;
            if (k >= 0 && k <= 26) line.push(point(k, j));
          }
          if (line.length > 1) lines.push(line);
        }
      matt(d, [0.8, 0.72, 0.54]);
      strokes(d, { o: [0.045, 0, 0], right: [0, 0, -1], up: [0, 1, 0] }, lines, 0.0042);
      rope(d);
      d.tube(
        Array.from({ length: 27 }, (_, i): Vec3 => [
          0.05,
          top(-half + (i / 26) * half * 2),
          half - (i / 26) * half * 2,
        ]),
        0.012,
        5,
      );
      for (let k = 0; k <= 12; k++) {
        const u = -half + (k / 12) * half * 2;
        if (k % 4 === 2) {
          glaze(d, k === 6 ? [0.86, 0.5, 0.16] : [0.16, 0.5, 0.36]);
          orb(d, 0.12, top(u) - 0.1, -u, 0.1, { sides: 14, rows: 9 });
          rope(d);
          rod(d, [0.05, top(u), -u], [0.12, top(u) - 0.02, -u], 0.008, 4);
        } else {
          matt(d, k % 2 ? [0.78, 0.32, 0.14] : [0.88, 0.7, 0.42]);
          rod(d, [0.055, top(u), -u - 0.05], [0.055, top(u), -u + 0.05], 0.034, 8);
        }
      }
      // Oars, crossed below the net
      for (const s of [-1, 1]) {
        const at = (t: number): Vec3 => [
          0.075 + (s > 0 ? 0.03 : 0),
          1.12 + t * 1.15,
          s * (-0.95 + t * 1.9),
        ];
        d.use('beam', [1.2, 1.02, 0.78], 0.1, 0.4 + s * 0.2);
        rod(d, at(0), at(0.78), 0.02, 7);
        plank(d, at(0.76), at(1.0), 0.15, 0.022, [1, 0, 0], { bevel: 0.008 });
        matt(d, s > 0 ? [0.78, 0.32, 0.14] : [0.92, 0.88, 0.76]);
        plank(d, at(0.9), at(1.004), 0.153, 0.025, [1, 0, 0], { bevel: 0.008 });
      }
      for (let k = 0; k < 3; k++) {
        // Shells and a star that came along in the net
        matt(d, [0.9, 0.82 - k * 0.1, 0.66]);
        const [u, y] = point(5 + k * 8, 6 + (k % 2));
        orb(d, 0.06, y, -u, 0.03 + rng.range(0, 0.012), { sides: 7, rows: 4, tall: 0.7 });
      }
    },
  };
}

/** Two trestles with the next bed for the pond, which is not finished yet. */
export function raftBench(x: number, z: number, turn: number): Piece {
  return {
    x,
    z,
    turn,
    large: true,
    solid: { hx: 0.42, hz: 0.98, top: 0.86 },
    draw(d, rng) {
      for (const b of [-0.6, 0.6]) {
        grey(d, 0.9, 0.3 + b * 0.3);
        slab(d, 0, 0.68, b, 0.42, 0.75, 0.04, 0, { bevel: 0.006 });
        for (const a of [-0.32, 0.32])
          for (const s of [-1, 1]) rod(d, [a, 0, b + s * 0.2], [a, 0.7, b + s * 0.02], 0.022, 6);
        slab(d, 0, 0.3, b, 0.34, 0.34, 0.015, 0, flat);
      }
      for (let k = 0; k < 8; k++) {
        const g = rng.range(0.88, 1.14);
        matt(d, [0.72 * g, 0.62 * g, 0.32 * g]);
        const a = -0.31 + k * 0.088;
        const end = k > 5 ? 0.35 : 0.95;
        rod(d, [a, 0.785, -0.95 + rng.range(-0.03, 0.03)], [a, 0.785, end], 0.036, 7);
        for (const b of [-0.4, 0.2]) {
          matt(d, [0.5 * g, 0.42 * g, 0.2 * g]);
          rod(d, [a, 0.785, b - 0.008], [a, 0.785, b + 0.008], 0.039, 7);
        }
      }
      grey(d, 0.7, 0.8);
      rod(d, [-0.4, 0.835, -0.6], [0.36, 0.835, -0.6], 0.02, 6);
      rope(d);
      for (let k = 0; k < 5; k++)
        d.tube(hoop(-0.31 + k * 0.088, 0.81, -0.6, 0.048, 8, [0.5, 0, 0.6], [0, 1, 0]), 0.006, 3);
      coil(d, 0.22, 0.82, 0.62, 0.1);
      // Knife, and a tray with heads that wait for their place
      matt(d, [0.62, 0.64, 0.66]);
      slab(d, -0.12, 0.822, 0.34, 0.09, 0.827, 0.012, 0.5, flat);
      wood(d, 0.7);
      slab(d, -0.24, 0.822, 0.275, 0.05, 0.838, 0.012, 0.5, flat);
      for (let k = 0; k < 3; k++) head(d.at(-0.2 + k * 0.14, 0.82, 0.8, k), rng, 0.1, k === 1);
      for (let k = 0; k < 6; k++) {
        const g = rng.range(0.85, 1.1);
        matt(d, [0.66 * g, 0.62 * g, 0.34 * g]);
        rod(
          d,
          [-0.16 + (k % 3) * 0.08, 0.38 + Math.floor(k / 3) * 0.07, -0.95],
          [-0.16 + (k % 3) * 0.08, 0.38 + Math.floor(k / 3) * 0.07, 0.9],
          0.034,
          6,
        );
      }
    },
  };
}
