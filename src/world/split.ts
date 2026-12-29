/**
 * Numbers per part: first index, count of indices, centre and radius of a sphere around it, how
 * many of its indices are needed from afar, and the number of its cell. The small details come last.
 */
export const PART = 8;

/** Cells per side into which the structures of a chunk are split, by level of detail. */
export const SPLIT = [4, 2, 1, 1] as const;

/** Distance in metres at which small details appear, and the one at which they go again. */
const FINE_IN = 45;
const FINE_OUT = 55;

/** Whether a part shows its small details. The gap keeps it from switching to and fro. */
export const showsFine = (distance: number, shown: boolean): boolean =>
  distance < (shown ? FINE_OUT : FINE_IN);

/**
 * Distance at which the houses of a cell change to their full shape, and back. A detail shows up to
 * 45 m plus the diagonal of its cell away, and it must never sit on the simple shape. No house
 * changes closer than whole blocks do, see `chunkLod`.
 */
const FULL_IN = 92;
const FULL_OUT = 116;
/**
 * In the street other houses hide most of what is far away. From a roof the simple shapes would be
 * seen, so both distances grow with every metre above this height. From about 19 m on they reach
 * beyond the closest blocks.
 */
const LOW = 5;
const PER_METRE = 14;

/** Whether the houses of a cell show their full shape. `height` is that of the eye above ground. */
export const showsFull = (distance: number, shown: boolean, height = 0): boolean =>
  distance < (shown ? FULL_OUT : FULL_IN) + Math.max(0, height - LOW) * PER_METRE;

/** Triangles that belong together, for each group its own list. */
export interface Grouped {
  index: Uint32Array;
  /** Group of each triangle. Those below 0 are left out. */
  group: Int8Array;
}

/** Puts the triangles of each group next to each other. Returns the index and one part per group. */
export function gatherGroups(
  position: Float32Array,
  { index, group }: Grouped,
  groups: number,
): { index: Uint32Array; parts: Float32Array } {
  const next = new Uint32Array(groups + 1);
  for (const g of group) if (g >= 0) next[g + 1]!++;
  for (let g = 0; g < groups; g++) next[g + 1]! += next[g]!;
  const first = next.slice();
  const sorted = new Uint32Array(first[groups]! * 3);
  group.forEach((g, t) => {
    if (g < 0) return;
    sorted.set(index.subarray(t * 3, t * 3 + 3), next[g]!++ * 3);
  });
  const parts = Array.from({ length: groups }, (_, g) => {
    const start = first[g]! * 3;
    const count = first[g + 1]! * 3 - start;
    const sphere = count > 0 ? sphereAround(position, sorted, start, count) : [0, 0, 0, 0];
    return [start, count, ...sphere, count, g];
  });
  return { index: sorted, parts: Float32Array.from(parts.flat()) };
}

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
    parts.push(start, count, ...sphereAround(position, index, start, count), coarse, i / 2);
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
