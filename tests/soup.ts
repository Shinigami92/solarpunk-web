import {
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Sphere,
  Vector3,
  type BufferAttribute,
  type Material,
  type Mesh,
  type Object3D,
} from 'three/webgpu';
import { SURFACES, type SurfaceMesh } from '../src/world/surface.ts';
import type { Volume } from '../src/world/towers/volumes.ts';

/** Triangles of models without a browser, in a tree that quickly finds what a look meets first. */
export type Vec = readonly [x: number, y: number, z: number];

export interface Hit {
  /** Share of the direction. */
  at: number;
  /** One would look through this triangle, because it is only drawn from its front. */
  back: boolean;
  triangle: number;
}

interface Model {
  position: ArrayLike<number>;
  index: ArrayLike<number>;
}

interface Way {
  move?: (p: Vec) => Vec;
  /** Colour of a corner. Two faces of one colour may lie in each other. */
  paint?: (corner: number) => string;
  /** Leaves out triangles by their first corner. */
  only?: (corner: number) => boolean;
  /** The material draws both sides. */
  both?: boolean;
}

/** Triangles in one leaf of the tree. */
const LEAF = 6;

export class Soup {
  /** Nine numbers for each triangle. */
  readonly points: number[] = [];
  readonly paint: string[] = [];
  private readonly both: boolean[] = [];
  private order = new Uint32Array(0);
  private boxes = new Float64Array(0);
  /** First triangle and count of a leaf, or the right child and 0. */
  private nodes = new Int32Array(0);
  private used = 0;

  get count(): number {
    return this.points.length / 9;
  }

  add({ position, index }: Model, { move = (p) => p, paint, only, both = false }: Way = {}): this {
    for (let i = 0; i < index.length; i += 3) {
      const first = index[i]!;
      if (only && !only(first)) continue;
      for (let k = 0; k < 3; k++) {
        const v = index[i + k]! * 3;
        this.points.push(...move([position[v]!, position[v + 1]!, position[v + 2]!]));
      }
      this.paint.push(paint?.(first) ?? '');
      this.both.push(both);
    }
    return this;
  }

  /** A part of the city, painted with its surfaces. */
  city(mesh: SurfaceMesh): this {
    const { surface, color } = mesh;
    return this.add(mesh, {
      paint: (v) =>
        `${SURFACES[surface[v * 4]!]} ${[0, 1, 2].map((k) => color[v * 3 + k]!.toFixed(2)).join()}`,
    });
  }

  /** Everything that the renderer shows of a group around a place, except glass and light. */
  scene(group: Object3D, x: number, z: number, reach: number): this {
    const spot = new Vector3();
    const matrix = new Matrix4();
    const ball = new Sphere();
    group.updateMatrixWorld(true);
    group.traverseVisible((object) => {
      const mesh = object as Mesh;
      const material = mesh.material as Material;
      if (!mesh.isMesh || material.transparent) return;
      const { index } = mesh.geometry;
      const position = mesh.geometry.getAttribute('position') as BufferAttribute;
      const count = mesh instanceof InstancedMesh ? mesh.count : 1;
      for (let i = 0; i < count; i++) {
        matrix.identity();
        if (mesh instanceof InstancedMesh) mesh.getMatrixAt(i, matrix);
        matrix.premultiply(mesh.matrixWorld);
        // Hidden ones have no size.
        if (Math.abs(matrix.determinant()) < 1e-9) continue;
        if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
        const { center, radius } = ball.copy(mesh.geometry.boundingSphere!).applyMatrix4(matrix);
        if (Math.hypot(center.x - x, center.z - z) > reach + radius) continue;
        const points = new Float32Array(position.count * 3);
        let near = false;
        for (let k = 0; k < position.count; k++) {
          spot
            .fromBufferAttribute(position, k)
            .applyMatrix4(matrix)
            .toArray(points, k * 3);
          near ||= Math.hypot(spot.x - x, spot.z - z) < reach;
        }
        if (near)
          this.add(
            {
              position: points,
              index: index?.array ?? points.map((_, k) => k).slice(0, position.count),
            },
            { both: material.side === DoubleSide, paint: () => `material ${material.id}` },
          );
      }
    });
    return this;
  }

  /** Has to be called after the last model. */
  build(): this {
    const { count, points } = this;
    this.order = Uint32Array.from({ length: count }, (_, i) => i);
    this.boxes = new Float64Array(count * 12 + 6);
    this.nodes = new Int32Array(count * 4 + 2);
    this.used = 0;
    const middle = (t: number, k: number): number =>
      points[t * 9 + k]! + points[t * 9 + 3 + k]! + points[t * 9 + 6 + k]!;
    const split = (from: number, to: number): number => {
      const node = this.used++;
      const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = from; i < to; i++) {
        const t = this.order[i]! * 9;
        for (let k = 0; k < 9; k++) {
          const value = points[t + k]!;
          box[k % 3] = Math.min(box[k % 3]!, value);
          box[(k % 3) + 3] = Math.max(box[(k % 3) + 3]!, value);
        }
      }
      this.boxes.set(box, node * 6);
      if (to - from <= LEAF) {
        this.nodes[node * 2] = from;
        this.nodes[node * 2 + 1] = to - from;
        return node;
      }
      const sizes = [0, 1, 2].map((k) => box[k + 3]! - box[k]!);
      const axis = sizes.indexOf(Math.max(...sizes));
      const part = this.order.slice(from, to).toSorted((a, b) => middle(a, axis) - middle(b, axis));
      this.order.set(part, from);
      const half = (from + to) >> 1;
      split(from, half);
      this.nodes[node * 2] = split(half, to);
      this.nodes[node * 2 + 1] = 0;
      return node;
    };
    if (count > 0) split(0, count);
    return this;
  }

  /** What a look meets first between two shares of its direction. */
  meet(
    e: Vec,
    d: Vec,
    from = 0,
    to = Infinity,
    skip?: (triangle: number) => boolean,
  ): Hit | undefined {
    const { points, order, boxes, nodes } = this;
    if (this.count === 0) return undefined;
    let best = to;
    let found = -1;
    let back = false;
    const stack = [0];
    while (stack.length > 0) {
      const node = stack.pop()!;
      let near = from;
      let far = best;
      for (let k = 0; k < 3 && near <= far; k++) {
        const low = boxes[node * 6 + k]!;
        const high = boxes[node * 6 + 3 + k]!;
        if (d[k] === 0) {
          if (e[k]! < low || e[k]! > high) far = -1;
          continue;
        }
        const a = (low - e[k]!) / d[k]!;
        const b = (high - e[k]!) / d[k]!;
        near = Math.max(near, Math.min(a, b) - 1e-9);
        far = Math.min(far, Math.max(a, b) + 1e-9);
      }
      if (near > far) continue;
      const first = nodes[node * 2]!;
      const size = nodes[node * 2 + 1]!;
      if (size === 0) {
        stack.push(first, node + 1);
        continue;
      }
      for (let i = first; i < first + size; i++) {
        const t = order[i]!;
        const o = t * 9;
        const ax = points[o]!;
        const ay = points[o + 1]!;
        const az = points[o + 2]!;
        const ux = points[o + 3]! - ax;
        const uy = points[o + 4]! - ay;
        const uz = points[o + 5]! - az;
        const vx = points[o + 6]! - ax;
        const vy = points[o + 7]! - ay;
        const vz = points[o + 8]! - az;
        const px = d[1] * vz - d[2] * vy;
        const py = d[2] * vx - d[0] * vz;
        const pz = d[0] * vy - d[1] * vx;
        const det = ux * px + uy * py + uz * pz;
        if (Math.abs(det) < 1e-14) continue;
        const tx = e[0] - ax;
        const ty = e[1] - ay;
        const tz = e[2] - az;
        const u = (tx * px + ty * py + tz * pz) / det;
        if (u < 0 || u > 1) continue;
        const qx = ty * uz - tz * uy;
        const qy = tz * ux - tx * uz;
        const qz = tx * uy - ty * ux;
        const v = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
        if (v < 0 || u + v > 1) continue;
        const at = (vx * qx + vy * qy + vz * qz) / det;
        if (at < from || at >= best || skip?.(t)) continue;
        best = at;
        found = t;
        back = det < 0 && !this.both[t];
      }
    }
    return found < 0 ? undefined : { at: best, back, triangle: found };
  }

  /** Triangles whose boxes come closer to a point than `reach`. */
  around(p: Vec, reach: number): number[] {
    const { order, boxes, nodes } = this;
    const result: number[] = [];
    const stack = this.count > 0 ? [0] : [];
    while (stack.length > 0) {
      const node = stack.pop()!;
      let away = false;
      for (let k = 0; k < 3 && !away; k++)
        away = p[k]! < boxes[node * 6 + k]! - reach || p[k]! > boxes[node * 6 + 3 + k]! + reach;
      if (away) continue;
      const first = nodes[node * 2]!;
      const size = nodes[node * 2 + 1]!;
      if (size === 0) stack.push(first, node + 1);
      else for (let i = first; i < first + size; i++) result.push(order[i]!);
    }
    return result;
  }

  corner(triangle: number, k: number): Vec {
    const o = triangle * 9 + k * 3;
    return [this.points[o]!, this.points[o + 1]!, this.points[o + 2]!];
  }

  normal(triangle: number): Vec {
    const [a, b, c] = [0, 1, 2].map((k) => this.corner(triangle, k)) as [Vec, Vec, Vec];
    return unit(cross(sub(b, a), sub(c, a)));
  }
}

const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const go = (a: Vec, d: Vec, t: number): Vec => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec): Vec => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

type Ground = (x: number, z: number) => number;

const within = (v: Volume, x: number, z: number, margin: number): boolean => {
  const [c, s] = [Math.cos(v.angle), Math.sin(v.angle)];
  const [dx, dz] = [x - v.x, z - v.z];
  return (
    Math.abs(dx * c + dz * s) < v.depth / 2 + margin &&
    Math.abs(dz * c - dx * s) < v.width / 2 + margin
  );
};

/** Heights on which a player can stand at a place, on the ground and on things. */
export function floors(volumes: readonly Volume[], ground: Ground, x: number, z: number): number[] {
  const low = ground(x, z);
  const near = volumes.filter((v) => within(v, x, z, 0.32));
  return [
    low,
    ...near.filter((v) => v.walkable && within(v, x, z, 0)).map(({ top }) => top),
  ].filter((y) => y >= low - 0.01 && !near.some((v) => v.top > y + 0.45 && v.bottom < y + 1.7));
}

export interface Looks {
  random: () => number;
  /** Where somebody has the eyes. Nobody can stand at a place that is undefined. */
  eye: () => Vec | undefined;
  rays: number;
  ground?: Ground;
  far?: number;
}

/**
 * Looks from many places at random spots of a model. Counts how often one meets the back of a face,
 * which is not drawn, and lists pairs of colours that flicker because they lie in the same plane.
 */
export function look(
  soup: Soup,
  { random, eye, rays, ground, far = 25 }: Looks,
): { hits: number; backs: number; flicker: string[] } {
  let hits = 0;
  let backs = 0;
  const flicker = new Set<string>();
  for (let i = 0; i < rays * 30 && hits < rays; i++) {
    const from = eye();
    if (!from) continue;
    // Small parts count as much as large ones.
    const triangle = Math.floor(random() * soup.count);
    const [a, b, c] = [0, 1, 2].map((k) => soup.corner(triangle, k)) as [Vec, Vec, Vec];
    const [u, v] = [random(), random()].toSorted((p, q) => p - q) as [number, number];
    const spot = go(go(a, sub(b, a), u), sub(c, a), 1 - v);
    const to = spot.map((value) => value + (random() - 0.5) * 0.06) as unknown as Vec;
    const way = unit(sub(to, from));
    const long = Math.hypot(...sub(to, from));
    if (long < 0.3 || long > far) continue;
    const hit = soup.meet(from, way, 0.08, long + 30);
    if (!hit) continue;
    const { at } = hit;
    const hidden =
      ground &&
      Array.from({ length: 24 }, (_, s) => go(from, way, ((s + 1) / 24) * at)).some(
        ([x, y, z]) => y < ground(x, z) + 0.01,
      );
    if (hidden) continue;
    hits++;
    const other = (t: number): boolean => t === hit.triangle;
    if (hit.back) {
      // At sharp edges both sides meet. What counts is the front right behind.
      const next = soup.meet(from, way, at, at + 0.004, other);
      if (!next || next.back) backs++;
      continue;
    }
    const n = soup.normal(hit.triangle);
    const steep = Math.max(0.05, Math.abs(dot(n, way)));
    const next = soup.meet(
      from,
      way,
      at - 1e-7,
      at + 0.0002 / steep,
      (t) =>
        other(t) || soup.paint[t] === soup.paint[hit.triangle] || dot(soup.normal(t), n) < 0.9995,
    );
    if (next && !next.back)
      flicker.add([hit.triangle, next.triangle].map((t) => soup.paint[t]!).join(' and '));
  }
  return { hits, backs, flicker: [...flicker] };
}

/** Distance of a point from a triangle. */
function apart(soup: Soup, triangle: number, p: Vec): number {
  const [a, b, c] = [0, 1, 2].map((k) => soup.corner(triangle, k)) as [Vec, Vec, Vec];
  const n = cross(sub(b, a), sub(c, a));
  const sides = [
    [a, b],
    [b, c],
    [c, a],
  ] as const;
  const l = Math.hypot(...n);
  if (l > 1e-12 && sides.every(([q, r]) => dot(cross(sub(r, q), sub(p, q)), n) >= 0))
    return Math.abs(dot(sub(p, a), n)) / l;
  return Math.min(
    ...sides.map(([q, r]) => {
      const d = sub(r, q);
      const t = Math.min(1, Math.max(0, dot(sub(p, q), d) / (dot(d, d) || 1)));
      return Math.hypot(...sub(p, go(q, d, t)));
    }),
  );
}

/** Groups of triangles that touch each other or come closer than `reach`, the largest first. */
export function pieces(soup: Soup, reach = 0.03): number[][] {
  const { count } = soup;
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const find = (i: number): number => {
    let at = i;
    while (parent[at] !== at) at = parent[at] = parent[parent[at]!]!;
    return at;
  };
  const join = (a: number, b: number): void => void (parent[find(a)] = find(b));
  const known = new Map<string, number>();
  for (let t = 0; t < count; t++) {
    for (let k = 0; k < 3; k++) {
      const key = soup
        .corner(t, k)
        .map((v) => Math.round(v * 2000))
        .join();
      const other = known.get(key);
      if (other === undefined) known.set(key, t);
      else join(t, other);
    }
  }
  const touch = (t: number, p: Vec): void => {
    for (const other of soup.around(p, reach))
      if (find(other) !== find(t) && apart(soup, other, p) < reach) join(t, other);
  };
  /** Follows the edges of a triangle until it belongs to another group. */
  const connect = (t: number, goal?: number): void => {
    const done = (): boolean => goal !== undefined && find(t) === find(goal);
    for (let k = 0; k < 3; k++) {
      const a = soup.corner(t, k);
      const d = sub(soup.corner(t, (k + 1) % 3), a);
      // Edges that run through other triangles
      for (let guard = 0; guard < 8 && !done(); guard++) {
        const hit = soup.meet(a, d, 0, 1, (other) => find(other) === find(t));
        if (!hit) break;
        join(t, hit.triangle);
      }
      const steps = Math.min(60, Math.floor(Math.hypot(...d) / reach / 1.4));
      for (let s = 0; s < Math.max(1, steps) && !done(); s++) touch(t, go(a, d, s / steps || 0));
    }
  };
  const all = Array.from({ length: count }, (_, i) => i);
  const sizes = new Map<number, number>();
  for (const t of all) sizes.set(find(t), (sizes.get(find(t)) ?? 0) + 1);
  const main = [...sizes].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
  const rest = (): number[] => all.filter((t) => find(t) !== find(main));
  // Most parts soon belong to the largest one, and the rest of their triangles needs no look.
  for (const t of all) if (find(t) !== find(main)) touch(t, soup.corner(t, 0));
  for (const t of all) if (find(t) !== find(main)) connect(t, main);
  // An edge of the large part can also run into a small one.
  const near = new Set(
    rest().flatMap((t) => [0, 1, 2].flatMap((k) => soup.around(soup.corner(t, k), 0.3))),
  );
  for (const t of near) connect(t);
  const groups = new Map<number, number[]>();
  for (let t = 0; t < count; t++) {
    const group = groups.get(find(t));
    if (group) group.push(t);
    else groups.set(find(t), [t]);
  }
  return [...groups.values()].toSorted((a, b) => b.length - a.length);
}
