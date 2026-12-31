import { apply, euler, type Mat, multiply } from '../../world/life/poses.ts';
import type { Random } from '../../world/random.ts';
import { Kit, type Tint } from './tram-kit.ts';
import { spline, type P3 } from './weave.ts';

/** What `drawStuff` draws on bicycles and boats. The colour of a vertex tints most of it. */
export const STUFF = {
  /** Paint in the colour of this copy. The tint is multiplied with it. */
  paint: 0,
  plain: 1,
  metal: 2,
  wood: 3,
  leather: 4,
  wicker: 5,
  rubber: 6,
  leaf: 7,
  /** White or red lamps of a vehicle. */
  lamp: 8,
  /** Lines and rings of light. */
  glow: 9,
  cells: 10,
  dial: 11,
  chain: 12,
  rope: 13,
  cloth: 14,
  /** Lanterns with a shade of paper. */
  lantern: 15,
  /** Planks of a hull: metres along it, and number of the plank. */
  hull: 16,
  /** Boards of a deck: metres across and along it. */
  deck: 17,
} as const;

const TAU = Math.PI * 2;

/** Points of a smooth curve through a few keys. */
export const bend = (keys: readonly P3[], steps: number): P3[] =>
  Array.from({ length: steps + 1 }, (_, i) => spline(keys, i / steps) as P3);

/** Placed at a point and turned around x, y and z, in the order of `euler`. */
export function stand(at: P3, x = 0, y = 0, z = 0): Mat {
  const m = euler(x, y, z);
  [m[3], m[7], m[11]] = at;
  return m;
}

/** A kit whose parts can be built around the origin and then put into their place. */
export class Workshop extends Kit {
  private pose: Mat | undefined;
  /** Share of the sides that round parts get. Copies in the city need fewer than the own ones. */
  private readonly round: number;

  constructor(round = 1) {
    super();
    this.round = round;
  }

  private few(sides: number, least: number): number {
    return sides <= least ? sides : Math.max(least, Math.round(sides * this.round));
  }

  override tube(
    points: readonly P3[],
    radius: number | ((t: number) => number),
    sides = 6,
    ends = false,
  ): void {
    const last = points.length - 1;
    const thin = this.round < 1 && last > 7;
    super.tube(
      thin ? points.filter((_, i) => i % 2 === 0 || i === last) : points,
      radius,
      this.few(sides, 4),
      ends,
    );
  }

  override turned(
    at: P3,
    axis: 'x' | 'y' | 'z',
    profile: readonly (readonly [r: number, at: number])[],
    sides: number,
  ): void {
    super.turned(at, axis, profile, this.few(sides, 6));
  }

  override blob(at: P3, half: P3, detail = 3, square = 0.45): void {
    super.blob(at, half, this.few(detail, 1), square);
  }

  /** Everything that `build` adds is turned and moved. Calls inside of each other add up. */
  put(pose: Mat, build: () => void): void {
    const before = this.pose;
    this.pose = before ? multiply(before, pose) : pose;
    build();
    this.pose = before;
  }

  override vertex(p: P3, n: P3, u: number, v: number): number {
    const { pose } = this;
    if (!pose) return super.vertex(p, n, u, v);
    const [a, b, c] = n;
    return super.vertex(
      [...apply(pose, p)] as P3,
      [
        pose[0]! * a + pose[1]! * b + pose[2]! * c,
        pose[4]! * a + pose[5]! * b + pose[6]! * c,
        pose[8]! * a + pose[9]! * b + pose[10]! * c,
      ],
      u,
      v,
    );
  }

  /** Thin leaf or petal that shows both sides. `along` is its way, `wide` points to its side. */
  leaf(from: P3, along: P3, wide: P3, droop: number, steps = 3, fold = 0.25): void {
    const rows = this.few(steps, 2);
    for (const side of [1, -1]) {
      const net = Array.from({ length: rows + 1 }, (_, i) => {
        const t = i / rows;
        const w = Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) ** 0.8 * 0.5;
        return [-1, 0, 1].map((k): P3 => [
          from[0] + along[0] * t + wide[0] * w * k,
          from[1] + along[1] * t + wide[1] * w * k - droop * t * t + Math.abs(k) * w * fold * 0.1,
          from[2] + along[2] * t + wide[2] * w * k,
        ]);
      });
      this.net(net, [0, side, side * 0.02], { uv: (_, i, j) => [i / rows, j / 2] });
    }
  }

  /** Small plant: leaves that spread from one point in all directions. */
  tuft(at: P3, size: number, count: number, rng: Random, tint: Tint, rows = 3): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + rng.range(-0.3, 0.3);
      const rise = rng.range(0.35, 1.25);
      const l = size * rng.range(0.7, 1.15);
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const flat = Math.cos(rise) * l;
      const k = rng.range(0.75, 1.25);
      this.use(STUFF.leaf, [tint[0] * k, tint[1] * k, tint[2] * k], 0.9);
      this.leaf(
        at,
        [c * flat, Math.sin(rise) * l, s * flat],
        [-s * l * 0.34, 0, c * l * 0.34],
        l * 0.3,
        rows,
      );
    }
  }

  /** Blossom of petals around a round heart, that looks up or to a side. */
  blossom(
    at: P3,
    radius: number,
    petals: number,
    tint: Tint,
    heart: Tint,
    lean = 0,
    turn = 0,
  ): void {
    this.put(stand(at, lean, turn), () => {
      this.use(STUFF.leaf, tint, 1);
      for (let i = 0; i < petals; i++) {
        const a = (i / petals) * TAU;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        this.leaf(
          [0, 0, 0],
          [c * radius, radius * 0.35, s * radius],
          [-s * radius * 0.8, 0, c * radius * 0.8],
          radius * 0.22,
          2,
        );
      }
      this.use(STUFF.plain, heart);
      this.blob([0, radius * 0.12, 0], [radius * 0.28, radius * 0.2, radius * 0.28], 2, 1);
    });
  }

  /** Straight bar between two points. */
  bar(a: P3, b: P3, radius: number, sides = 6): void {
    this.tube([a, b], radius, sides);
  }

  /** Ring in the plane that is square to x, y or z. */
  ring(
    [x, y, z]: P3,
    axis: 'x' | 'y' | 'z',
    r: number,
    thick: number,
    around = 24,
    sides = 6,
  ): void {
    const steps = this.few(around, 6);
    super.tube(
      Array.from({ length: steps + 1 }, (_, i): P3 => {
        const a = ((i % steps) / steps) * TAU;
        const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
        if (axis === 'x') return [x, y + c, z + s];
        if (axis === 'y') return [x + c, y, z + s];
        return [x + c, y + s, z];
      }),
      thick,
      this.few(sides, 4),
    );
  }

  /** Solar panel in the shape of a leaf, with a frame and a middle rib. It lies flat along +z. */
  solarLeaf(length: number, width: number, rows = 8, frame = 0.004): void {
    const half = (t: number): number =>
      width * 0.5 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94)) ** 0.75 * (1.12 - 0.3 * t);
    const arch = (t: number, k: number): number =>
      Math.sin(t * Math.PI) * length * 0.05 - k * k * width * 0.08;
    const across = [-1, -0.5, 0, 0.5, 1];
    const net = (lift: number): P3[][] =>
      Array.from({ length: rows + 1 }, (_, i) => {
        const t = i / rows;
        return across.map((k): P3 => [k * half(t), arch(t, k) + lift, t * length]);
      });
    this.use(STUFF.cells);
    this.net(net(0.003), [0, 1, 0], { uv: (p) => [p[0], p[2]] });
    this.use(STUFF.plain, [0.55, 0.53, 0.48]);
    this.net(net(-0.003), [0, -1, 0]);
    const edge = (k: number): P3[] =>
      Array.from({ length: rows + 1 }, (_, i) => {
        const t = i / rows;
        return [k * half(t), arch(t, k), t * length] as P3;
      });
    this.use(STUFF.metal, [0.62, 0.42, 0.18]);
    this.tube([...edge(-1), ...edge(1).toReversed(), edge(-1)[0]!], frame, 5);
    this.tube(edge(0), frame * 0.7, 4);
  }
}
