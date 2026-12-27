/** Numbers per part: first index, count of indices, then centre and radius of a sphere around it. */
export const PART = 6;

/**
 * Sorts the triangles of a mesh into square cells, so that each pass can skip the cells it doesn't
 * see. Only the order of the triangles changes. Returns the parts, see `PART`.
 */
export function splitMesh(
  position: Float32Array,
  index: Uint32Array,
  x0: number,
  z0: number,
  size: number,
  cells: number,
): Float32Array {
  const triangles = index.length / 3;
  const cellOf = new Uint8Array(triangles);
  const counts = new Uint32Array(cells * cells);
  const clampCell = (value: number): number =>
    Math.max(0, Math.min(cells - 1, Math.floor((value / size) * cells)));
  for (let t = 0; t < triangles; t++) {
    const [a, b, c] = [index[t * 3]! * 3, index[t * 3 + 1]! * 3, index[t * 3 + 2]! * 3];
    const x = (position[a]! + position[b]! + position[c]!) / 3 - x0;
    const z = (position[a + 2]! + position[b + 2]! + position[c + 2]!) / 3 - z0;
    const cell = clampCell(z) * cells + clampCell(x);
    cellOf[t] = cell;
    counts[cell]!++;
  }
  const next = new Uint32Array(cells * cells);
  for (let cell = 1; cell < next.length; cell++) next[cell] = next[cell - 1]! + counts[cell - 1]!;
  const first = next.slice();
  const source = index.slice();
  for (let t = 0; t < triangles; t++) {
    const to = next[cellOf[t]!]!++ * 3;
    index[to] = source[t * 3]!;
    index[to + 1] = source[t * 3 + 1]!;
    index[to + 2] = source[t * 3 + 2]!;
  }
  const parts: number[] = [];
  for (let cell = 0; cell < counts.length; cell++) {
    if (counts[cell] === 0) continue;
    const start = first[cell]! * 3;
    const count = counts[cell]! * 3;
    parts.push(start, count, ...sphereAround(position, index, start, count));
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
