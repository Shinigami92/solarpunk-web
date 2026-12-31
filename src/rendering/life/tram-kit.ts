import type { P3, WeaveMesh } from './weave.ts';

/** What the material of a tram draws. The colour of a vertex tints it. */
export const PART = {
  /** Lacquer of the body with its livery. */
  shell: 0,
  /** Painted or moulded parts. */
  plain: 1,
  metal: 2,
  wood: 3,
  fabric: 4,
  floor: 5,
  rubber: 6,
  garden: 7,
  /** Head and tail lights. */
  lamp: 8,
  /** Lamps for the passengers. */
  light: 9,
  cells: 10,
  /** Screens of the driver. */
  screen: 11,
} as const;
export type Part = (typeof PART)[keyof typeof PART];

/** In place of a way along z: parts that rise at a stop and lie flat on the roof during the ride. */
export const RISE = 10;
/** Height of the joints on the roof around which they fold. */
export const FOLD = 3.47;

export type Tint = readonly [number, number, number];
export type Surface = (u: number, v: number) => P3;

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: P3, b: P3): P3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: P3): P3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Direction that a surface looks to: along its first parameter x along its second one. */
export function normalOf(at: Surface, u: number, v: number): P3 {
  const e = 2e-3;
  const du = sub(at(u + e, v), at(u - e, v));
  const dv = sub(at(u, v + e), at(u, v - e));
  return unit(cross(du, dv));
}

/**
 * Collects the triangles of a tram, a bicycle or a boat. Every vertex knows its part, its tint and
 * how it moves.
 */
export class Kit {
  private readonly points: number[] = [];
  private readonly normals: number[] = [];
  private readonly looks: number[] = [];
  private readonly tints: number[] = [];
  private readonly indices: number[] = [];
  private part = 0;
  private tint: Tint = [1, 1, 1];
  private shade = 1;
  /** Leaves of doors move along z by this, times how far they are open. */
  slide = 0;

  /** `shade` is the light that reaches the surface. Everything below 1 lies inside. */
  use(part: number, tint: Tint = [1, 1, 1], shade = 1): this {
    this.part = part;
    this.tint = tint;
    this.shade = shade;
    return this;
  }

  get triangles(): number {
    return this.indices.length / 3;
  }

  vertex(p: P3, n: P3, u: number, v: number): number {
    this.points.push(...p);
    this.normals.push(...n);
    this.looks.push(this.part, this.shade, u, v);
    this.tints.push(...this.tint, this.slide);
    return this.points.length / 3 - 1;
  }

  triangle(a: number, b: number, c: number): void {
    this.indices.push(a, b, c);
  }

  /**
   * Part of a smooth surface between given values of both parameters. Cells can be left out. The
   * front looks along du x dv, or the other way with `flip`.
   */
  patch(
    at: Surface,
    us: readonly number[],
    vs: readonly number[],
    {
      flip = false,
      skip,
      uv,
    }: {
      flip?: boolean;
      skip?: (u: number, v: number) => boolean;
      uv?: (p: P3, u: number, v: number) => readonly [number, number];
    } = {},
  ): void {
    const ids = us.map(() => new Int32Array(vs.length).fill(-1));
    const get = (i: number, j: number): number => {
      const known = ids[i]![j]!;
      if (known >= 0) return known;
      const u = us[i]!;
      const v = vs[j]!;
      const p = at(u, v);
      const n = normalOf(at, u, v);
      const [s, t] = uv?.(p, u, v) ?? [u, v];
      return (ids[i]![j] = this.vertex(p, flip ? [-n[0], -n[1], -n[2]] : n, s, t));
    };
    for (let i = 0; i + 1 < us.length; i++) {
      for (let j = 0; j + 1 < vs.length; j++) {
        if (skip?.((us[i]! + us[i + 1]!) / 2, (vs[j]! + vs[j + 1]!) / 2)) continue;
        const [a, b, c, d] = [get(i, j), get(i + 1, j), get(i + 1, j + 1), get(i, j + 1)];
        if (flip) this.indices.push(a, c, b, a, d, c);
        else this.indices.push(a, b, c, a, c, d);
      }
    }
  }

  /**
   * Net through rows of points with smooth normals. It looks to the side that `front` points to,
   * so nobody has to think about the order of the points.
   */
  net(
    rows: readonly (readonly P3[])[],
    front: P3 | ((p: P3) => P3),
    {
      closed = false,
      skip,
      uv,
    }: {
      closed?: boolean;
      skip?: (i: number, j: number) => boolean;
      uv?: (p: P3, i: number, j: number) => readonly [number, number];
    } = {},
  ): void {
    const last = rows.length - 1;
    const wide = rows[0]!.length - 1;
    const normals = rows.map((row, i) =>
      row.map((_, j): P3 => {
        // Sharp corners are several points at the same place, so neighbours may be farther away.
        let along: P3 = [0, 0, 0];
        for (let k = 1; k <= wide && Math.hypot(...along) < 1e-5; k++) {
          const left = closed ? (j - k + wide) % wide : Math.max(0, j - k);
          const right = closed ? (j + k) % wide : Math.min(wide, j + k);
          along = sub(row[right]!, row[left]!);
        }
        const across = sub(rows[Math.min(last, i + 1)]![j]!, rows[Math.max(0, i - 1)]![j]!);
        return unit(cross(along, across));
      }),
    );
    let sum = 0;
    rows.forEach((row, i) =>
      row.forEach((p, j) => {
        const to = typeof front === 'function' ? front(p) : front;
        const n = normals[i]![j]!;
        sum += n[0] * to[0] + n[1] * to[1] + n[2] * to[2];
      }),
    );
    const flip = sum < 0;
    const first = this.points.length / 3;
    rows.forEach((row, i) =>
      row.forEach((p, j) => {
        const n = normals[i]![j]!;
        const [u, v] = uv?.(p, i, j) ?? [p[2], p[1]];
        this.vertex(p, flip ? [-n[0], -n[1], -n[2]] : n, u, v);
      }),
    );
    for (let i = 0; i < last; i++) {
      for (let j = 0; j < wide; j++) {
        if (skip?.(i, j)) continue;
        const a = first + i * (wide + 1) + j;
        const c = a + wide + 1;
        if (flip) this.indices.push(a, c, a + 1, a + 1, c, c + 1);
        else this.indices.push(a, a + 1, c, a + 1, c + 1, c);
      }
    }
  }

  /** Rounded box. A small `square` makes it boxy, 1 makes it an egg. */
  blob([x, y, z]: P3, half: P3, detail = 3, square = 0.45): void {
    const pow = (v: number): number => Math.sign(v) * Math.abs(v) ** square;
    // The first and last ring are so small that no hole shows, however square the box is.
    const pole = Math.min(0.004, 0.01 ** (1 / square) / Math.PI);
    const rows = Array.from({ length: detail * 2 + 1 }, (_, i) => {
      const a = (Math.min(Math.max(i / (detail * 2), pole), 1 - pole) * Math.PI) as number;
      const ring = pow(Math.sin(a));
      return Array.from({ length: detail * 4 + 1 }, (__, j): P3 => {
        const b = ((j % (detail * 4)) / (detail * 4)) * Math.PI * 2;
        return [
          x + half[0] * ring * pow(Math.cos(b)),
          y + half[1] * pow(Math.cos(a)),
          z + half[2] * ring * pow(Math.sin(b)),
        ];
      });
    });
    this.net(rows, (p) => [p[0] - x, p[1] - y, p[2] - z], { closed: true });
  }

  /** Flat quad whose front is where the points run counter-clockwise. */
  quad(a: P3, b: P3, c: P3, d: P3): void {
    const n = unit(cross(sub(b, a), sub(d, a)));
    const wide = Math.hypot(...sub(b, a));
    const high = Math.hypot(...sub(d, a));
    const i = this.vertex(a, n, 0, 0);
    this.vertex(b, n, wide, 0);
    this.vertex(c, n, wide, high);
    this.vertex(d, n, 0, high);
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  box([x, y, z]: P3, [hx, hy, hz]: P3): void {
    const p = (a: number, b: number, c: number): P3 => [x + a * hx, y + b * hy, z + c * hz];
    this.quad(p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1));
    this.quad(p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1));
    this.quad(p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1));
    this.quad(p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1));
    this.quad(p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1));
    this.quad(p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1));
  }

  /**
   * Round bar through a line of points. The radius may change on the way. Its ends stay open
   * unless `ends` asks for lids: most of them end inside something else.
   */
  tube(
    points: readonly P3[],
    radius: number | ((t: number) => number),
    sides = 6,
    ends = false,
  ): void {
    const rows = points.length - 1;
    const closed = Math.hypot(...sub(points[0]!, points[rows]!)) < 1e-5;
    let side: P3 | undefined;
    const rings: number[][] = [];
    let run = 0;
    points.forEach((c, j) => {
      let before = points[j > 0 ? j - 1 : closed ? rows - 1 : 0]!;
      let after = points[j < rows ? j + 1 : closed ? 1 : rows]!;
      for (let k = 2; k <= rows && Math.hypot(...sub(after, before)) < 1e-5; k++) {
        before = points[closed ? (j - k + rows * 2) % rows : Math.max(0, j - k)]!;
        after = points[closed ? (j + k) % rows : Math.min(rows, j + k)]!;
      }
      const t = unit(sub(after, before));
      // The side of the row before, turned as little as possible
      const from: P3 = side ?? (Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]);
      const dot = from[0] * t[0] + from[1] * t[1] + from[2] * t[2];
      side = unit([from[0] - t[0] * dot, from[1] - t[1] * dot, from[2] - t[2] * dot]);
      const up = cross(t, side);
      const r = typeof radius === 'number' ? radius : radius(j / rows);
      if (j > 0) run += Math.hypot(...sub(c, before));
      rings.push(
        Array.from({ length: sides + 1 }, (_, k) => {
          const a = (k / sides) * Math.PI * 2;
          const [cos, sin] = [Math.cos(a), Math.sin(a)];
          const n: P3 = [
            side![0] * cos + up[0] * sin,
            side![1] * cos + up[1] * sin,
            side![2] * cos + up[2] * sin,
          ];
          return this.vertex(
            [c[0] + n[0] * r, c[1] + n[1] * r, c[2] + n[2] * r],
            n,
            run,
            (k / sides) * r * 6.28,
          );
        }),
      );
    });
    for (let j = 0; j < rows; j++) {
      for (let k = 0; k < sides; k++) {
        const [a, b] = [rings[j]![k]!, rings[j]![k + 1]!];
        const [c, d] = [rings[j + 1]![k]!, rings[j + 1]![k + 1]!];
        this.indices.push(a, b, d, a, d, c);
      }
    }
    if (!ends) return;
    const [first, last] = [rings[0]!, rings[rows]!];
    for (let k = 1; k + 1 < sides; k++)
      this.indices.push(first[0]!, first[k + 1]!, first[k]!, last[0]!, last[k]!, last[k + 1]!);
  }

  /**
   * Turned shape around an axis along x, y or z. The profile lists radius and place, and its places
   * have to grow where the shape is seen from outside.
   */
  turned(
    [x, y, z]: P3,
    axis: 'x' | 'y' | 'z',
    profile: readonly (readonly [r: number, at: number])[],
    sides: number,
  ): void {
    const at: Surface = (u, v) => {
      const i = Math.min(profile.length - 2, Math.max(0, Math.floor(u)));
      const f = u - i;
      const r = Math.max(0, profile[i]![0] + (profile[i + 1]![0] - profile[i]![0]) * f);
      const h = profile[i]![1] + (profile[i + 1]![1] - profile[i]![1]) * f;
      const [c, s] = [Math.cos(v) * r, Math.sin(v) * r];
      if (axis === 'y') return [x + s, y + h, z + c];
      if (axis === 'x') return [x + h, y + c, z + s];
      return [x + c, y + s, z + h];
    };
    const vs = Array.from({ length: sides + 1 }, (_, i) => (i / sides) * Math.PI * 2);
    // Every ring of the profile is an edge.
    for (let k = 0; k + 1 < profile.length; k++) {
      const e = 0.01;
      const rows = [k + e, k + 1 - e];
      const ids = rows.map((u, q) =>
        vs.map((v) => {
          const n = normalOf(at, k + 0.5, v);
          return this.vertex(at(k + q, v), [-n[0], -n[1], -n[2]], u, v * 0.2);
        }),
      );
      for (let i = 0; i < sides; i++) {
        const [a, b] = [ids[0]![i]!, ids[0]![i + 1]!];
        const [c, d] = [ids[1]![i]!, ids[1]![i + 1]!];
        this.indices.push(a, b, d, a, d, c);
      }
    }
  }

  build(): WeaveMesh {
    return {
      position: new Float32Array(this.points),
      normal: new Float32Array(this.normals),
      extra: {
        look: { data: new Float32Array(this.looks), size: 4 },
        tint: { data: new Float32Array(this.tints), size: 4 },
      },
      index: new Uint32Array(this.indices),
    };
  }
}
