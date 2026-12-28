/**
 * Numbers per part: first index, count of indices, centre and radius of a sphere around it, and
 * how many of its indices are needed from afar. The small details come after those.
 */
export const PART = 7;

/** Cells per side into which the structures of a chunk are split, by level of detail. */
export const SPLIT = [4, 2, 1, 1] as const;

/** Distance in metres at which small details appear, and the one at which they go again. */
const FINE_IN = 45;
const FINE_OUT = 55;

/** Whether a part shows its small details. The gap keeps it from switching to and fro. */
export const showsFine = (distance: number, shown: boolean): boolean =>
  distance < (shown ? FINE_OUT : FINE_IN);

/**
 * Sorts the triangles of a mesh into square cells, so that each pass can skip the cells it doesn't
 * see. In each cell the triangles that are marked as fine come last. Only the order of the
 * triangles changes. Returns the parts, see `PART`.
 */
export function splitMesh(
  position: Float32Array,
  index: Uint32Array,
  x0: number,
  z0: number,
  size: number,
  cells: number,
  fine?: Uint8Array,
): Float32Array {
  const triangles = index.length / 3;
  // Two groups per cell: first the coarse triangles, then the fine ones.
  const groupOf = new Uint8Array(triangles);
  const counts = new Uint32Array(cells * cells * 2);
  const clampCell = (value: number): number =>
    Math.max(0, Math.min(cells - 1, Math.floor((value / size) * cells)));
  for (let t = 0; t < triangles; t++) {
    const [a, b, c] = [index[t * 3]! * 3, index[t * 3 + 1]! * 3, index[t * 3 + 2]! * 3];
    const x = (position[a]! + position[b]! + position[c]!) / 3 - x0;
    const z = (position[a + 2]! + position[b + 2]! + position[c + 2]!) / 3 - z0;
    const group = (clampCell(z) * cells + clampCell(x)) * 2 + (fine?.[t] ?? 0);
    groupOf[t] = group;
    counts[group]!++;
  }
  const next = new Uint32Array(counts.length);
  for (let i = 1; i < next.length; i++) next[i] = next[i - 1]! + counts[i - 1]!;
  const first = next.slice();
  const source = index.slice();
  for (let t = 0; t < triangles; t++) {
    const to = next[groupOf[t]!]!++ * 3;
    index[to] = source[t * 3]!;
    index[to + 1] = source[t * 3 + 1]!;
    index[to + 2] = source[t * 3 + 2]!;
  }
  const parts: number[] = [];
  for (let i = 0; i < counts.length; i += 2) {
    const coarse = counts[i]! * 3;
    const count = coarse + counts[i + 1]! * 3;
    if (count === 0) continue;
    const start = first[i]! * 3;
    parts.push(start, count, ...sphereAround(position, index, start, count), coarse);
  }
  return Float32Array.from(parts);
}

function sphereAround(
  position: Float32Array,
  index: Uint32Array,
  start: number,
  count: number,
): [x: number, y: number, z: number, radius: number] {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let i = start; i < start + count; i++) {
    for (let axis = 0; axis < 3; axis++) {
      const value = position[index[i]! * 3 + axis]!;
      if (value < low[axis]!) low[axis] = value;
      if (value > high[axis]!) high[axis] = value;
    }
  }
  const [x, y, z] = low.map((value, axis) => (value + high[axis]!) / 2) as [number, number, number];
  let radius = 0;
  for (let i = start; i < start + count; i++) {
    const at = index[i]! * 3;
    const far =
      (position[at]! - x) ** 2 + (position[at + 1]! - y) ** 2 + (position[at + 2]! - z) ** 2;
    if (far > radius) radius = far;
  }
  // A little more for the rounding to 32 bits
  return [x, y, z, Math.sqrt(radius) + 0.01];
}
